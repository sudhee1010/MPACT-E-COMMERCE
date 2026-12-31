import crypto from "crypto";
import defaultRazorpay from "../utils/razorpay.js";
import Order from "../models/Order.js";
import CodCheckoutIntent from "../models/CodCheckoutIntent.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import Coupon from "../models/Coupon.js";
import sendEmail from "../utils/sendEmail.js";
import { sendOrderConfirmation } from "../utils/sendWhatsappOTP.js";
import { calculateCouponDiscount } from "../utils/couponUtils.js";
import { formatOrderNumber } from "../utils/formatOrderId.js";
import {
  getOrCreateStoreSettings,
  getEffectiveShippingCharge,
} from "./storeSettingsController.js";
import {
  resolveShippingRate,
  createShiprocketOrder,
  isShiprocketConfigured,
} from "../services/shiprocketService.js";
import {
  calculateCodFee,
  calculateOrderTotals,
  roundCurrency,
  toPaise,
} from "../utils/codFeeUtils.js";
import {
  confirmCodFeePayment,
  confirmCodCheckoutIntent,
  recordPrepaidPayment,
} from "../utils/codPaymentService.js";

let razorpayClientOverride = null;
export const __setRazorpayClientForTests = (client) => {
  razorpayClientOverride = client;
};
const getRazorpayClient = () => razorpayClientOverride || defaultRazorpay;

const validateShippingAddressForCheckout = (shippingAddress) => {
  if (!shippingAddress || typeof shippingAddress !== "object") {
    return "Shipping address is required";
  }
  if (!String(shippingAddress.address || "").trim()) {
    return "Delivery address is required";
  }
  if (!String(shippingAddress.city || "").trim()) {
    return "Delivery city is required";
  }
  if (!/^\d{6}$/.test(String(shippingAddress.pincode || "").trim())) {
    return "A valid 6-digit delivery pincode is required";
  }
  if (!/^\d{10}$/.test(String(shippingAddress.phone || "").replace(/\D/g, "").slice(-10))) {
    return "A valid 10-digit phone number is required";
  }
  return null;
};

const resolveValidatedItemsForCheckout = async (userId, directOrderItems) => {
  const orderType = Array.isArray(directOrderItems) && directOrderItems.length > 0 ? "direct" : "cart";
  let orderItems = [];

  if (orderType === "direct") {
    for (const rawItem of directOrderItems) {
      const qty = Number(rawItem.qty || rawItem.quantity || 1);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error("Invalid product quantity");
      }
      const productId = rawItem.product?._id || rawItem.product;
      const product = productId ? await Product.findById(productId) : null;
      if (product) {
        if (!product.isActive) {
          throw new Error(`Product "${product.name}" is currently unavailable`);
        }
        if (product.countInStock < qty) {
          throw new Error(`Insufficient stock for "${product.name}"`);
        }
        orderItems.push({
          product: product._id,
          name: product.name,
          quantity: qty,
          price: Number(product.price),
          image: product.images?.[0]?.url || rawItem.image || "",
        });
      } else {
        orderItems.push({
          product: productId,
          name: rawItem.name,
          quantity: qty,
          price: Number(rawItem.price),
          image: rawItem.image || "",
        });
      }
    }
  } else {
    const cart = await Cart.findOne({ user: userId }).populate("items.product");
    if (!cart || cart.items.length === 0) {
      throw new Error("Cart is empty");
    }
    for (const item of cart.items) {
      const qty = Number(item.quantity || 0);
      if (!item.product || qty <= 0) {
        throw new Error("Cart contains an invalid product or quantity");
      }
      if (item.product.isActive === false) {
        throw new Error(`Product "${item.product.name}" is currently unavailable`);
      }
      if (typeof item.product.countInStock === "number" && item.product.countInStock < qty) {
        throw new Error(`Insufficient stock for "${item.product.name}"`);
      }
      orderItems.push({
        product: item.product._id,
        name: item.product.name,
        quantity: qty,
        price: Number(item.price ?? item.product.price),
        image: item.product.images?.[0]?.url || "",
      });
    }
  }

  const subtotal = roundCurrency(
    orderItems.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0)
  );
  return { orderType, orderItems, subtotal };
};

/* =========================================================
   CREATE RAZORPAY ORDER
========================================================= */
export const createPaymentOrder = async (req, res) => {
  try {
    const {
      orderId,
      orderItems: directOrderItems,
      couponCode,
      shippingAddress,
      selectedCourierId,
    } = req.body;
    let totalAmount = 0;

    if (orderId) {
      const order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }
      if (order.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Not authorized" });
      }
      totalAmount = Number(order.totalAmount);
    } else {
      let subtotal = 0;
      let discount = 0;
      let orderItems = [];

      if (directOrderItems?.length) {
        orderItems = directOrderItems.map((item) => ({
          product: item.product,
          quantity: item.qty || item.quantity || 1,
          price: item.price,
        }));
        subtotal = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      } else {
        const cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
        if (!cart || cart.items.length === 0) {
          return res.status(400).json({ message: "Cart is empty" });
        }
        orderItems = cart.items.map((item) => ({
          product: item.product._id,
          quantity: item.quantity,
          price: item.price,
        }));
        subtotal = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      }

      const codeToValidate = couponCode?.trim();
      if (codeToValidate) {
        const coupon = await Coupon.findOne({
          code: codeToValidate.toUpperCase(),
          isActive: true,
          expiryDate: { $gte: new Date() },
        });
        if (coupon) {
          const { totalDiscount, anyEligible } = await calculateCouponDiscount(
            coupon,
            orderItems,
            req.user._id.toString()
          );
          if (anyEligible) discount = totalDiscount;
        }
      }

      const storeSettings = await getOrCreateStoreSettings();
      const taxableAmount = Math.max(subtotal - discount, 0);
      const taxAmount = Math.round(taxableAmount * 0.05 * 100) / 100;
      const rateInfo = await resolveShippingRate({
        deliveryPincode: shippingAddress?.pincode,
        orderItems,
        cod: false,
        declaredValue: taxableAmount + taxAmount,
        selectedCourierId,
        storeSettings,
      });
      const shippingCharge = rateInfo.shippingCharge;
      totalAmount = Math.round((taxableAmount + taxAmount + shippingCharge) * 100) / 100;
    }

    if (!totalAmount || totalAmount <= 0) {
      return res.status(400).json({ message: "Invalid order amount" });
    }

    const razorpayOrder = await getRazorpayClient().orders.create({
      amount: Math.round(totalAmount * 100),
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
    });

    res.status(200).json({
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Create payment order error:", error);
    res.status(500).json({
      message: "Failed to create payment order",
      error: error.message,
    });
  }
};

/* =========================================================
   VERIFY PAYMENT
========================================================= */
export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      orderId,
      shippingAddress,
      orderItems: directOrderItems,
      couponCode,
      selectedCourierId,
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Invalid payment data" });
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ message: "Payment verification failed" });
    }

    let order;

    // 1. If order already existed in DB
    if (orderId) {
      order = await Order.findById(orderId).populate("user", "email name");
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }
      if (order.user._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Not authorized" });
      }
      order.paymentStatus = "paid";
      order.orderStatus = "placed";
      order.paymentResult = {
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      };
      await order.save();
    } else {
      // 2. Create Order IN DB NOW AFTER VERIFIED PAYMENT
      let orderItems = [];
      let subtotal = 0;
      let discount = 0;
      let appliedCouponObj = null;
      const orderType = directOrderItems?.length ? "direct" : "cart";

      if (orderType === "direct") {
        orderItems = directOrderItems.map((item) => ({
          product: item.product,
          name: item.name,
          quantity: item.qty || item.quantity || 1,
          price: item.price,
          image: item.image || "",
        }));
        subtotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
      } else {
        const cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
        if (!cart || cart.items.length === 0) {
          return res.status(400).json({ message: "Cart is empty" });
        }
        orderItems = cart.items.map((item) => ({
          product: item.product._id,
          name: item.product.name,
          quantity: item.quantity,
          price: item.price,
          image: item.product.images?.[0]?.url || "",
        }));
        subtotal = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      }

      const codeToValidate = couponCode?.trim();
      if (codeToValidate) {
        const coupon = await Coupon.findOne({
          code: codeToValidate.toUpperCase(),
          isActive: true,
          expiryDate: { $gte: new Date() },
        });
        if (coupon) {
          const { totalDiscount, anyEligible } = await calculateCouponDiscount(
            coupon,
            orderItems,
            req.user._id.toString()
          );
          if (anyEligible) {
            discount = totalDiscount;
            appliedCouponObj = { code: coupon.code, discount: totalDiscount };
          }
        }
      }

      const storeSettings = await getOrCreateStoreSettings();
      const taxableAmount = Math.max(subtotal - discount, 0);
      const taxAmount = Math.round(taxableAmount * 0.05 * 100) / 100;
      const rateInfo = await resolveShippingRate({
        deliveryPincode: shippingAddress?.pincode,
        orderItems,
        cod: false,
        declaredValue: taxableAmount + taxAmount,
        selectedCourierId,
        storeSettings,
      });
      const shippingCharge = rateInfo.shippingCharge;
      const totalAmount = Math.round((taxableAmount + taxAmount + shippingCharge) * 100) / 100;

      order = await Order.create({
        user: req.user._id,
        orderItems,
        shippingAddress,
        paymentMethod: "Razorpay",
        subtotal,
        discount,
        taxAmount,
        shippingCharge,
        codCharge: 0,
        totalAmount,
        couponApplied: discount > 0,
        appliedCoupon: appliedCouponObj,
        orderStatus: "placed",
        paymentStatus: "paid",
        orderType,
        paymentResult: {
          razorpayOrderId: razorpay_order_id,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
        },
        shiprocket: {
          selectedCourierId:
            rateInfo.courier?.courierCompanyId ||
            (selectedCourierId ? Number(selectedCourierId) : null),
          courierCompanyId: rateInfo.courier?.courierCompanyId || null,
          courierName: rateInfo.courier?.courierName || null,
          estimatedDeliveryDate: rateInfo.courier?.etd || null,
          rateSource: rateInfo.rateSource || "flat",
        },
      });
    }

    /* ================= RECORD PREPAID PAYMENT RECORD ================= */
    await recordPrepaidPayment({
      order,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
    });

    /* ================= COUPON REDEEM ================= */
    if (order.appliedCoupon?.code) {
      const coupon = await Coupon.findOne({ code: order.appliedCoupon.code.toUpperCase() });
      if (coupon) {
        const userId = order.user._id || req.user._id;
        /* Only increment global usage count, allow unlimited per-user reuse */
        coupon.usedCount = (coupon.usedCount || 0) + 1;
        for (const item of order.orderItems) {
          const rule = coupon.applicableProducts?.find(
            (r) => r.product.toString() === item.product.toString()
          );
          if (rule) {
            if (!Array.isArray(rule.usedBy)) rule.usedBy = [];
            if (!rule.usedBy.some((id) => id.toString() === userId.toString())) {
              rule.usedBy.push(userId);
            }
          }
        }
        await coupon.save();
      }
    }

    /* ================= CLEAR CART ================= */
    if (order.orderType !== "direct") {
      const cart = await Cart.findOne({ user: req.user._id });
      if (cart) {
        cart.items = [];
        cart.totalPrice = 0;
        cart.appliedCoupon = null;
        await cart.save();
      }
    }

    /* ================= SEND CONFIRMATIONS ================= */
    try {
      const orderWithDetails = await Order.findById(order._id)
        .populate("user", "name phone email")
        .populate("orderItems.product", "name")
        .populate("shippingAddress");

      await sendOrderConfirmation(orderWithDetails);

      if (orderWithDetails?.user?.email) {
        await sendEmail({
          to: orderWithDetails.user.email,
          subject: "Order Confirmed",
          text: `Hi ${orderWithDetails.user.name || "Customer"},\n\nYour order (#${formatOrderNumber(order)}) has been successfully placed.\nTotal Paid: ₹${order.totalAmount}\n\nThank you for shopping with us!`,
        });
      }
    } catch (msgErr) {
      console.error("Order notification error:", msgErr);
    }

    /* ================= AUTO-SYNC PAID ORDER TO SHIPROCKET ================= */
    if (isShiprocketConfigured()) {
      try {
        const srOrder = await Order.findById(order._id).populate("user", "name phone email");
        const srResult = await createShiprocketOrder(srOrder, { silent: true });
        if (srResult?.order) {
          order = srResult.order;
        }
      } catch (srErr) {
        console.error("Razorpay Shiprocket auto-create error:", srErr.message);
      }
    }

    res.status(200).json({
      message: "Payment successful",
      order,
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    res.status(500).json({
      message: "Payment verification error",
      error: error.message,
    });
  }
};

/* =========================================================
   CANCEL PAYMENT / ORDER
========================================================= */
export const cancelPayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // 🔐 Authorization check
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    // ❌ Already cancelled
    if (order.orderStatus === "cancelled") {
      return res.status(400).json({ message: "Order already cancelled" });
    }

    // ❌ Paid orders cannot be cancelled here
    if (order.paymentStatus === "paid") {
      return res.status(400).json({ message: "Cannot cancel a paid order" });
    }

    // ✅ Cancel order
    order.paymentStatus = "cancelled";
    order.orderStatus = "cancelled";
    order.cancelledBy = "system"; // or "user" based on caller

    await order.save();

    return res.status(200).json({
      message: "Order cancelled successfully",
      order
    });

  } catch (error) {
    console.error("Cancel payment error:", error);
    return res.status(500).json({ message: error.message });
  }
};

/* =========================================================
   CREATE RAZORPAY ORDER FOR COD FEE ONLY (UPFRONT)
   POST /api/payment/create-cod-fee-order
   - Validates cart/products/quantities/address
   - Calculates subtotal, discount, tax, shipping, COD fee (backend only)
   - Creates Razorpay payment order for COD FEE ONLY (never full order value)
   - Keeps order in "initiated" status until COD fee payment is verified
========================================================= */
export const createCodFeePaymentOrder = async (req, res) => {
  try {
    const {
      orderId,
      shippingAddress,
      orderItems: directOrderItems,
      couponCode,
      selectedCourierId,
    } = req.body;

    const storeSettings = await getOrCreateStoreSettings();
    if (!storeSettings.codEnabled) {
      return res.status(400).json({ message: "Cash on Delivery is currently unavailable" });
    }

    let order = null;
    let codFee = 0;
    let codFeeMeta = null;

    if (orderId) {
      order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({ message: "Order not found" });
      }
      if (order.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Not authorized" });
      }
      if (order.codFeePayment?.status === "paid") {
        return res.status(400).json({ message: "COD fee is already paid for this order" });
      }
      if (order.orderStatus === "cancelled" || order.orderStatus === "delivered") {
        return res.status(400).json({ message: "Order cannot be paid in its current state" });
      }

      const subtotal = roundCurrency(
        order.subtotal ||
          order.orderItems.reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0)
      );
      const discount = roundCurrency(order.discount || 0);
      codFeeMeta = calculateCodFee({ settings: storeSettings, subtotal, discount });
      codFee = codFeeMeta.codFee;

      const totals = calculateOrderTotals({
        subtotal,
        discount,
        shippingCharge: order.shippingCharge ?? getEffectiveShippingCharge(storeSettings),
        codFee,
        codFeePaid: codFee,
      });

      order.paymentMethod = "COD";
      order.subtotal = totals.subtotal;
      order.discount = totals.discount;
      order.taxAmount = totals.taxAmount;
      order.shippingCharge = totals.shippingCharge;
      order.codCharge = codFee;
      order.codFeeType = codFeeMeta.codFeeType;
      order.codFeeConfigSnapshot = codFeeMeta.snapshot;
      order.totalAmount = totals.totalAmount;
      order.deliveryPayment = {
        balanceAmount: totals.deliveryBalance,
        collectedAmount: 0,
        status: "pending",
      };
    } else {
      const addrErr = validateShippingAddressForCheckout(shippingAddress);
      if (addrErr) {
        return res.status(400).json({ message: addrErr });
      }

      let resolved;
      try {
        resolved = await resolveValidatedItemsForCheckout(req.user._id, directOrderItems);
      } catch (itemErr) {
        return res.status(400).json({ message: itemErr.message });
      }

      const { orderType, orderItems, subtotal } = resolved;

      let discount = 0;
      let appliedCouponObj = null;
      const codeToValidate = couponCode?.trim();
      if (codeToValidate) {
        const coupon = await Coupon.findOne({
          code: codeToValidate.toUpperCase(),
          isActive: true,
          expiryDate: { $gte: new Date() },
        });
        if (coupon) {
          const limitReached =
            coupon.maxRedemptions > 0 && coupon.usedCount >= coupon.maxRedemptions;
          if (!limitReached) {
            const { totalDiscount, anyEligible } = await calculateCouponDiscount(
              coupon,
              orderItems,
              req.user._id.toString()
            );
            if (anyEligible) {
              discount = roundCurrency(totalDiscount);
              appliedCouponObj = { code: coupon.code, discount };
            }
          }
        }
      }

      const taxableBeforeShipping = Math.max(roundCurrency(subtotal - discount), 0);
      const preliminaryTax = roundCurrency(taxableBeforeShipping * 0.05);
      const rateInfo = await resolveShippingRate({
        deliveryPincode: shippingAddress?.pincode,
        orderItems,
        cod: true,
        declaredValue: taxableBeforeShipping + preliminaryTax,
        selectedCourierId,
        storeSettings,
      });

      codFeeMeta = calculateCodFee({ settings: storeSettings, subtotal, discount });
      codFee = codFeeMeta.codFee;

      const totals = calculateOrderTotals({
        subtotal,
        discount,
        shippingCharge: rateInfo.shippingCharge,
        codFee,
        codFeePaid: codFee,
      });

      // If configured COD fee is ₹0, no upfront Razorpay payment is needed
      if (codFee <= 0) {
        return res.status(200).json({
          requiresUpfrontPayment: false,
          codFee: 0,
          codFeeType: codFeeMeta.codFeeType,
          deliveryBalance: totals.totalAmount,
          totalAmount: totals.totalAmount,
        });
      }

      // Create Razorpay order strictly for the COD FEE ONLY (never full order value)
      // IMPORTANT: Store a temporary CodCheckoutIntent (NOT an Order in MongoDB)
      // so failed/abandoned attempts NEVER appear in Admin Orders or Customer Orders.
      const intent = await CodCheckoutIntent.create({
        user: req.user._id,
        orderItems,
        shippingAddress,
        orderType,
        subtotal: totals.subtotal,
        discount: totals.discount,
        appliedCoupon: appliedCouponObj,
        couponApplied: discount > 0,
        taxAmount: totals.taxAmount,
        shippingCharge: totals.shippingCharge,
        codCharge: codFee,
        codFeeType: codFeeMeta.codFeeType,
        codFeeConfigSnapshot: codFeeMeta.snapshot,
        totalAmount: totals.totalAmount,
        deliveryBalance: totals.deliveryBalance,
        shiprocket: {
          selectedCourierId:
            rateInfo.courier?.courierCompanyId ||
            (selectedCourierId ? Number(selectedCourierId) : null),
          courierCompanyId: rateInfo.courier?.courierCompanyId || null,
          courierName: rateInfo.courier?.courierName || null,
          estimatedDeliveryDate: rateInfo.courier?.etd || null,
          rateSource: rateInfo.rateSource || "flat",
        },
        status: "pending",
      });

      const feeInPaise = toPaise(codFee);
      const razorpayOrder = await getRazorpayClient().orders.create({
        amount: feeInPaise,
        currency: "INR",
        receipt: `cod_fee_${intent._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
        notes: {
          checkoutIntentId: intent._id.toString(),
          paymentPurpose: "cod_fee",
          codFeeAmount: String(codFee),
          deliveryBalance: String(totals.deliveryBalance),
        },
      });

      intent.razorpayOrderId = razorpayOrder.id;
      await intent.save();

      return res.status(200).json({
        requiresUpfrontPayment: true,
        checkoutIntentId: intent._id,
        orderId: intent._id,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || "INR",
        key: process.env.RAZORPAY_KEY_ID,
        codFee,
        codFeeType: intent.codFeeType,
        codFeeConfigSnapshot: intent.codFeeConfigSnapshot,
        subtotal: intent.subtotal,
        discount: intent.discount,
        taxAmount: intent.taxAmount,
        shippingCharge: intent.shippingCharge,
        totalAmount: intent.totalAmount,
        deliveryBalance: intent.deliveryBalance,
      });
    }

    // If configured COD fee is ₹0, no Razorpay payment is needed
    if (codFee <= 0) {
      order.codFeePayment = {
        amount: 0,
        paidAmount: 0,
        status: "not_required",
      };
      order.deliveryPayment = {
        balanceAmount: order.totalAmount,
        collectedAmount: 0,
        status: "pending",
      };
      await order.save();

      return res.status(200).json({
        requiresUpfrontPayment: false,
        orderId: order._id,
        codFee: 0,
        codFeeType: order.codFeeType,
        deliveryBalance: order.totalAmount,
        totalAmount: order.totalAmount,
      });
    }

    // Create Razorpay order strictly for the COD FEE ONLY (never full order value)
    const feeInPaise = toPaise(codFee);
    const razorpayOrder = await getRazorpayClient().orders.create({
      amount: feeInPaise,
      currency: "INR",
      receipt: `cod_fee_${order._id.toString().slice(-8)}_${Date.now().toString().slice(-6)}`,
      notes: {
        orderId: order._id.toString(),
        paymentPurpose: "cod_fee",
        codFeeAmount: String(codFee),
        deliveryBalance: String(order.deliveryPayment.balanceAmount),
      },
    });

    order.codFeePayment = {
      ...(order.codFeePayment?.toObject?.() || order.codFeePayment || {}),
      amount: codFee,
      paidAmount: 0,
      status: "pending",
      razorpayOrderId: razorpayOrder.id,
    };
    await order.save();

    return res.status(200).json({
      requiresUpfrontPayment: true,
      orderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency || "INR",
      key: process.env.RAZORPAY_KEY_ID,
      codFee,
      codFeeType: order.codFeeType,
      codFeeConfigSnapshot: order.codFeeConfigSnapshot,
      subtotal: order.subtotal,
      discount: order.discount,
      taxAmount: order.taxAmount,
      shippingCharge: order.shippingCharge,
      totalAmount: order.totalAmount,
      deliveryBalance: order.deliveryPayment.balanceAmount,
    });
  } catch (error) {
    console.error("Create COD fee payment order error:", error);
    return res.status(500).json({
      message: "Failed to initiate COD fee payment",
      error: error.message,
    });
  }
};

/* =========================================================
   VERIFY COD FEE PAYMENT (RAZORPAY)
   POST /api/payment/verify-cod-fee
   - Verifies HMAC signature
   - Idempotently confirms COD order ONLY after successful verification
   - Sets paymentStatus = "partially_paid", deliveryBalance = orderTotal - codFeePaid
========================================================= */
export const verifyCodFeePayment = async (req, res) => {
  try {
    const {
      checkoutIntentId,
      orderId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    const targetId = checkoutIntentId || orderId;
    if (!targetId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Invalid COD fee payment verification data" });
    }

    // 1. Check CodCheckoutIntent first (standard flow: Order is created ONLY after verification)
    let intent = await CodCheckoutIntent.findById(targetId);
    if (!intent) {
      intent = await CodCheckoutIntent.findOne({ razorpayOrderId: razorpay_order_id });
    }

    if (intent) {
      if (intent.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Not authorized" });
      }
      if (intent.razorpayOrderId && intent.razorpayOrderId !== razorpay_order_id) {
        return res.status(400).json({ message: "Razorpay order ID mismatch" });
      }

      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (expectedSignature !== razorpay_signature) {
        if (intent.status !== "confirmed") {
          intent.status = "failed";
          intent.failureReason = "Invalid Razorpay signature";
          await intent.save();
        }
        return res.status(400).json({ message: "COD fee payment verification failed" });
      }

      const result = await confirmCodCheckoutIntent({
        intent,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        verifiedAmount: intent.codCharge,
        source: "verify",
      });

      return res.status(200).json({
        message: result.alreadyProcessed
          ? "COD fee payment already verified"
          : "COD fee verified and order confirmed",
        alreadyProcessed: result.alreadyProcessed,
        order: result.order,
      });
    }

    // 2. Fallback: existing Order retry flow
    const order = await Order.findById(targetId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if ((order.paymentMethod || "").toUpperCase() !== "COD") {
      return res.status(400).json({ message: "Order is not a COD order" });
    }

    if (
      order.codFeePayment?.razorpayOrderId &&
      order.codFeePayment.razorpayOrderId !== razorpay_order_id
    ) {
      return res.status(400).json({ message: "Razorpay order ID mismatch" });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      if (order.codFeePayment?.status !== "paid") {
        order.codFeePayment.status = "failed";
        await order.save();
      }
      return res.status(400).json({ message: "COD fee payment verification failed" });
    }

    const result = await confirmCodFeePayment({
      order,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      verifiedAmount: order.codFeePayment?.amount ?? order.codCharge,
      source: "verify",
    });

    return res.status(200).json({
      message: result.alreadyProcessed
        ? "COD fee payment already verified"
        : "COD fee verified and order confirmed",
      alreadyProcessed: result.alreadyProcessed,
      order: result.order,
    });
  } catch (error) {
    console.error("Verify COD fee payment error:", error);
    return res.status(500).json({
      message: error.message || "COD fee payment verification failed",
    });
  }
};

/* =========================================================
   RECORD FAILED COD FEE PAYMENT (DOES NOT CREATE/CONFIRM ORDER)
   POST /api/payment/cod-fee-failed
========================================================= */
export const markCodFeePaymentFailed = async (req, res) => {
  try {
    const targetId = req.body?.checkoutIntentId || req.body?.orderId;
    const reason = req.body?.reason;
    if (!targetId) {
      return res.status(400).json({ message: "checkoutIntentId or orderId is required" });
    }

    // 1. Mark CodCheckoutIntent failed (no Order exists in DB)
    const intent = await CodCheckoutIntent.findById(targetId);
    if (intent) {
      if (intent.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: "Not authorized" });
      }
      if (intent.status === "confirmed") {
        return res.status(200).json({ message: "COD fee already paid" });
      }
      intent.status = "failed";
      intent.failureReason = reason || "Payment cancelled or failed";
      await intent.save();
      return res.status(200).json({
        message: reason || "COD fee payment failed. Order was not created.",
        orderCreated: false,
      });
    }

    // 2. Legacy fallback for existing initiated Order
    const order = await Order.findById(targetId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    if (order.codFeePayment?.status === "paid") {
      return res.status(200).json({ message: "COD fee already paid", order });
    }

    order.codFeePayment = {
      ...(order.codFeePayment?.toObject?.() || order.codFeePayment || {}),
      status: "failed",
    };
    order.orderStatus = "initiated";
    order.paymentStatus = "failed";
    await order.save();

    return res.status(200).json({
      message: reason || "COD fee payment failed. Order was not confirmed.",
      order,
    });
  } catch (error) {
    console.error("Mark COD fee failed error:", error);
    return res.status(500).json({ message: error.message });
  }
};

/* =========================================================
   RAZORPAY WEBHOOK RECONCILIATION (IDEMPOTENT)
   POST /api/payment/webhook
========================================================= */
export const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSecret =
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET;
    const signature = req.headers?.["x-razorpay-signature"];
    const eventId = req.headers?.["x-razorpay-event-id"] || null;

    if (!webhookSecret || !signature) {
      return res.status(401).json({ message: "Missing Razorpay webhook signature" });
    }

    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (expectedSignature !== signature) {
      return res.status(401).json({ message: "Invalid Razorpay webhook signature" });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderEntity = req.body?.payload?.order?.entity;

    const rzpOrderId = paymentEntity?.order_id || orderEntity?.id || null;
    const rzpPaymentId = paymentEntity?.id || null;
    const paidAmountRupees =
      paymentEntity?.amount !== undefined ? roundCurrency(Number(paymentEntity.amount) / 100) : null;

    if (!rzpOrderId) {
      return res.status(200).json({ received: true, ignored: true });
    }

    // 1. Match CodCheckoutIntent by razorpayOrderId first
    const codIntent = await CodCheckoutIntent.findOne({ razorpayOrderId: rzpOrderId });
    if (codIntent) {
      if (event === "payment.captured" || event === "order.paid") {
        const result = await confirmCodCheckoutIntent({
          intent: codIntent,
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPaymentId,
          verifiedAmount: paidAmountRupees,
          webhookEventId: eventId,
          source: "webhook",
        });
        return res.status(200).json({
          received: true,
          matched: true,
          alreadyProcessed: result.alreadyProcessed,
          orderId: result.order._id,
          orderStatus: result.order.orderStatus,
          paymentStatus: result.order.paymentStatus,
        });
      }

      if (event === "payment.failed") {
        if (codIntent.status !== "confirmed") {
          codIntent.status = "failed";
          codIntent.failureReason = paymentEntity?.error_description || "Webhook payment.failed";
          await codIntent.save();
        }
        return res.status(200).json({
          received: true,
          matched: true,
          orderCreated: false,
          codFeeStatus: "failed",
        });
      }

      return res.status(200).json({ received: true, matched: true, event });
    }

    // 2. Fallback: Match existing Order by razorpayOrderId
    const codOrder = await Order.findOne({ "codFeePayment.razorpayOrderId": rzpOrderId });
    if (!codOrder) {
      return res.status(200).json({ received: true, matched: false });
    }

    if (event === "payment.captured" || event === "order.paid") {
      const result = await confirmCodFeePayment({
        order: codOrder,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        verifiedAmount: paidAmountRupees,
        webhookEventId: eventId,
        source: "webhook",
      });

      return res.status(200).json({
        received: true,
        matched: true,
        alreadyProcessed: result.alreadyProcessed,
        orderId: codOrder._id,
        orderStatus: result.order.orderStatus,
        paymentStatus: result.order.paymentStatus,
      });
    }

    if (event === "payment.failed") {
      if (codOrder.codFeePayment?.status !== "paid") {
        codOrder.codFeePayment.status = "failed";
        codOrder.codFeePayment.webhookProcessedAt = new Date();
        codOrder.codFeePayment.webhookEventId = eventId;
        codOrder.paymentStatus = "failed";
        codOrder.orderStatus = "initiated";
        await codOrder.save();
      }
      return res.status(200).json({
        received: true,
        matched: true,
        orderId: codOrder._id,
        orderStatus: codOrder.orderStatus,
        codFeeStatus: codOrder.codFeePayment.status,
      });
    }

    return res.status(200).json({ received: true, matched: true, event });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return res.status(500).json({ message: error.message || "Webhook processing failed" });
  }
};
