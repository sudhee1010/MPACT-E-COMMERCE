import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Coupon from "../models/Coupon.js";
import PaymentRecord from "../models/PaymentRecord.js";
import { roundCurrency } from "./codFeeUtils.js";
import { sendOrderConfirmation } from "./sendWhatsappOTP.js";
import {
  createShiprocketOrder,
  isShiprocketConfigured,
} from "../services/shiprocketService.js";

/**
 * Idempotently confirms an upfront COD fee payment (called by /verify-cod-fee OR Razorpay webhook).
 *
 * Guarantees:
 * - Never confirms twice or creates duplicate PaymentRecord rows.
 * - Keeps overall order.paymentStatus as "partially_paid" (NEVER "paid") until delivery collection.
 * - Records remaining delivery balance = orderTotal - codFeePaid.
 * - Redeems coupon, clears cart, triggers Happilee WhatsApp confirmation, and pushes to Shiprocket once.
 */
export const confirmCodFeePayment = async ({
  order,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature = null,
  verifiedAmount = null,
  webhookEventId = null,
  source = "verify",
}) => {
  if (!order) {
    throw new Error("Order not found");
  }

  // Strict idempotency check: if COD fee is already paid, do not re-process or duplicate records
  if (order.codFeePayment?.status === "paid") {
    if (webhookEventId && !order.codFeePayment.webhookEventId) {
      order.codFeePayment.webhookEventId = webhookEventId;
      order.codFeePayment.webhookProcessedAt = new Date();
      await order.save();
    }
    return { alreadyProcessed: true, order };
  }

  const expectedFee = roundCurrency(order.codFeePayment?.amount ?? order.codCharge ?? 0);
  const paidAmount =
    verifiedAmount !== null && verifiedAmount !== undefined
      ? roundCurrency(verifiedAmount)
      : expectedFee;

  if (paidAmount < expectedFee) {
    throw new Error(
      `Paid COD fee (₹${paidAmount.toFixed(2)}) is less than required COD fee (₹${expectedFee.toFixed(2)})`
    );
  }

  const now = new Date();
  const deliveryBalance = roundCurrency(Math.max(order.totalAmount - paidAmount, 0));

  // Upsert separate PaymentRecord for COD fee payment (unique index on { order, type })
  await PaymentRecord.findOneAndUpdate(
    { order: order._id, type: "cod_fee" },
    {
      $setOnInsert: {
        order: order._id,
        user: order.user?._id || order.user,
        type: "cod_fee",
        method: "Razorpay",
        currency: "INR",
      },
      $set: {
        amount: paidAmount,
        status: "paid",
        razorpayOrderId: razorpayOrderId || order.codFeePayment?.razorpayOrderId || null,
        razorpayPaymentId: razorpayPaymentId || null,
        razorpaySignature: razorpaySignature || null,
        webhookEventId: webhookEventId || order.codFeePayment?.webhookEventId || null,
        verifiedAt: now,
        notes: `Upfront COD fee verified via ${source}`,
      },
    },
    { upsert: true, new: true }
  );

  // Update Order COD fee payment + delivery balance + overall paymentStatus
  order.codFeePayment = {
    ...(order.codFeePayment?.toObject?.() || order.codFeePayment || {}),
    amount: expectedFee,
    paidAmount,
    status: "paid",
    razorpayOrderId: razorpayOrderId || order.codFeePayment?.razorpayOrderId || null,
    razorpayPaymentId: razorpayPaymentId || null,
    razorpaySignature: razorpaySignature || order.codFeePayment?.razorpaySignature || null,
    verifiedAt: now,
    webhookProcessedAt:
      source === "webhook" ? now : order.codFeePayment?.webhookProcessedAt || null,
    webhookEventId: webhookEventId || order.codFeePayment?.webhookEventId || null,
  };

  order.deliveryPayment = {
    ...(order.deliveryPayment?.toObject?.() || order.deliveryPayment || {}),
    balanceAmount: deliveryBalance,
    collectedAmount: 0,
    status: "pending",
  };

  // CRITICAL: Do NOT mark fully paid when only the COD fee is received
  order.paymentStatus = "partially_paid";
  order.orderStatus = "placed";

  await order.save();

  const userId = order.user?._id || order.user;

  // Redeem coupon once
  if (order.appliedCoupon?.code) {
    try {
      const coupon = await Coupon.findOne({ code: order.appliedCoupon.code.toUpperCase() });
      if (coupon) {
        coupon.usedCount = (coupon.usedCount || 0) + 1;
        for (const item of order.orderItems || []) {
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
    } catch (couponErr) {
      console.error("COD coupon redeem error:", couponErr.message);
    }
  }

  // Clear cart if cart checkout
  if (order.orderType !== "direct" && userId) {
    try {
      const cart = await Cart.findOne({ user: userId });
      if (cart) {
        cart.items = [];
        cart.totalPrice = 0;
        cart.appliedCoupon = null;
        await cart.save();
      }
    } catch (cartErr) {
      console.error("COD clear cart error:", cartErr.message);
    }
  }

  // Send Happilee WhatsApp confirmation ONLY after COD fee verification
  try {
    const orderWithDetails = await Order.findById(order._id)
      .populate("user", "name phone email")
      .populate("orderItems.product", "name");
    await sendOrderConfirmation(orderWithDetails);
  } catch (notifyErr) {
    console.error("COD Happilee confirmation error:", notifyErr.message);
  }

  // Auto-sync confirmed COD order to Shiprocket (non-blocking)
  if (isShiprocketConfigured()) {
    try {
      const srOrder = await Order.findById(order._id).populate("user", "name phone email");
      const srResult = await createShiprocketOrder(srOrder, { silent: true });
      if (srResult?.order?.shiprocket) {
        order.shiprocket = srResult.order.shiprocket;
      }
    } catch (srErr) {
      console.error("COD Shiprocket auto-create error:", srErr.message);
    }
  }

  return { alreadyProcessed: false, order };
};

/**
 * Records remaining delivery balance collection for a COD order.
 * Prevents collecting/recording the delivery balance twice.
 * Marks overall order.paymentStatus = "paid" only after delivery collection succeeds.
 */
export const recordDeliveryCollection = async ({
  order,
  collectedBy = "admin",
  reference = null,
  allowAlreadyCollected = false,
}) => {
  if (!order) {
    throw new Error("Order not found");
  }

  if ((order.paymentMethod || "").toUpperCase() !== "COD") {
    throw new Error("Not a COD order");
  }

  // Prevent double collection
  if (order.deliveryPayment?.status === "collected" || order.paymentStatus === "paid") {
    if (allowAlreadyCollected) {
      return { alreadyCollected: true, order };
    }
    throw new Error("Delivery balance has already been collected for this order");
  }

  // If COD fee was required, it must have been paid upfront before collecting delivery balance
  const requiredCodFee = roundCurrency(order.codFeePayment?.amount ?? order.codCharge ?? 0);
  if (requiredCodFee > 0 && order.codFeePayment?.status === "pending") {
    throw new Error("Cannot collect delivery balance because the upfront COD fee has not been paid");
  }

  const paidCodFee =
    order.codFeePayment?.status === "paid"
      ? roundCurrency(order.codFeePayment.paidAmount ?? requiredCodFee)
      : 0;

  const balanceAmount =
    order.deliveryPayment?.balanceAmount > 0
      ? roundCurrency(order.deliveryPayment.balanceAmount)
      : roundCurrency(Math.max(order.totalAmount - paidCodFee, 0));

  const now = new Date();

  // Separate PaymentRecord for delivery balance collection (unique index on { order, type })
  const existingRecord = await PaymentRecord.findOne({
    order: order._id,
    type: "delivery_collection",
    status: "paid",
  });

  if (existingRecord) {
    if (allowAlreadyCollected) {
      return { alreadyCollected: true, order };
    }
    throw new Error("Delivery balance has already been collected for this order");
  }

  await PaymentRecord.findOneAndUpdate(
    { order: order._id, type: "delivery_collection" },
    {
      $setOnInsert: {
        order: order._id,
        user: order.user?._id || order.user,
        type: "delivery_collection",
        method: "COD",
        currency: "INR",
      },
      $set: {
        amount: balanceAmount,
        status: "paid",
        collectedAt: now,
        collectedBy,
        reference: reference || null,
        notes: `Remaining delivery balance collected via ${collectedBy}`,
      },
    },
    { upsert: true, new: true }
  );

  order.deliveryPayment = {
    ...(order.deliveryPayment?.toObject?.() || order.deliveryPayment || {}),
    balanceAmount,
    collectedAmount: balanceAmount,
    status: "collected",
    collectedAt: now,
    collectedBy,
    reference: reference || null,
  };

  // Overall order is NOW fully paid
  order.paymentStatus = "paid";
  await order.save();

  return { alreadyCollected: false, order };
};

/**
 * Records a full prepaid Razorpay order payment in PaymentRecord idempotently.
 */
export const recordPrepaidPayment = async ({
  order,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) => {
  if (!order) return;
  await PaymentRecord.findOneAndUpdate(
    { order: order._id, type: "prepaid_order" },
    {
      $setOnInsert: {
        order: order._id,
        user: order.user?._id || order.user,
        type: "prepaid_order",
        method: "Razorpay",
        currency: "INR",
      },
      $set: {
        amount: roundCurrency(order.totalAmount),
        status: "paid",
        razorpayOrderId: razorpayOrderId || null,
        razorpayPaymentId: razorpayPaymentId || null,
        razorpaySignature: razorpaySignature || null,
        verifiedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );
};
