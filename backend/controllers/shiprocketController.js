import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import {
  isShiprocketConfigured,
  getPickupConfig,
  checkServiceability,
  resolveShippingRate,
  calculatePackageMetrics,
  createShiprocketOrder,
  assignAwbToShipment,
  schedulePickupForShipment,
  generateLabelForShipment,
  generateManifestForShipment,
  cancelShiprocketShipment,
  fetchLiveTrackingForOrder,
  mapShiprocketStatusToOrderStatus,
  getPickupLocations,
} from "../services/shiprocketService.js";
import {
  getOrCreateStoreSettings,
  getEffectiveShippingCharge,
  getEffectiveCodCharge,
} from "./storeSettingsController.js";
import {
  deductStockForDeliveredOrder,
  restoreStockForReturnedOrder,
  isValidObjectId,
} from "../utils/orderInventory.js";
import { recordDeliveryCollection } from "../utils/codPaymentService.js";

/**
 * Helper: Applies a mapped local order status update from Shiprocket tracking/webhook safely.
 */
export const applyShiprocketOrderStatusSync = async (order, mappedStatus) => {
  if (!order || !mappedStatus) return false;

  const terminalStatuses = ["cancelled", "returned"];
  if (terminalStatuses.includes(order.orderStatus)) {
    return false;
  }

  let changed = false;

  if (mappedStatus === "delivered" && order.orderStatus !== "delivered") {
    order.orderStatus = "delivered";
    order.deliveredAt = order.deliveredAt || new Date();
    // For COD orders, delivery means the remaining delivery balance was collected by courier
    if ((order.paymentMethod || "").toLowerCase() === "cod") {
      try {
        await recordDeliveryCollection({
          order,
          collectedBy: "shiprocket_webhook",
          allowAlreadyCollected: true,
        });
      } catch (collErr) {
        console.error(
          `Shiprocket COD delivery collection warning for order ${order._id}:`,
          collErr.message
        );
        order.paymentStatus = "paid";
      }
    }
    try {
      await deductStockForDeliveredOrder(order);
    } catch (stockErr) {
      console.error(
        `Shiprocket delivered stock deduction warning for order ${order._id}:`,
        stockErr.message
      );
    }
    changed = true;
  } else if (mappedStatus === "returned" && order.orderStatus !== "returned") {
    order.orderStatus = "returned";
    order.isReturned = true;
    order.returnedAt = order.returnedAt || new Date();
    if (order.paymentStatus === "paid") {
      order.paymentStatus = "refunded";
    }
    try {
      await restoreStockForReturnedOrder(order);
    } catch (stockErr) {
      console.error(
        `Shiprocket RTO stock restore warning for order ${order._id}:`,
        stockErr.message
      );
    }
    changed = true;
  } else if (mappedStatus === "cancelled" && order.orderStatus !== "delivered") {
    order.orderStatus = "cancelled";
    order.paymentStatus = order.paymentStatus === "paid" ? "refunded" : "cancelled";
    order.cancelledBy = order.cancelledBy || "system";
    changed = true;
  } else if (
    mappedStatus === "shipped" &&
    ["initiated", "placed", "packed"].includes(order.orderStatus)
  ) {
    order.orderStatus = "shipped";
    changed = true;
  } else if (
    mappedStatus === "packed" &&
    ["initiated", "placed"].includes(order.orderStatus)
  ) {
    order.orderStatus = "packed";
    changed = true;
  }

  if (changed) {
    await order.save();
  }
  return changed;
};

/* =========================================================
   PUBLIC: PINCODE SERVICEABILITY & ETD CHECK
   GET /api/shiprocket/serviceability?pincode=682001&productId=...&qty=1&cod=0
========================================================= */
export const getServiceability = async (req, res) => {
  try {
    const { pincode, weight, cod = "0", declaredValue, productId, qty = "1" } = req.query;
    const cleanPincode = String(pincode || "").trim();

    if (!/^\d{6}$/.test(cleanPincode)) {
      return res.status(400).json({
        message: "Please enter a valid 6-digit Indian pincode",
      });
    }

    const storeSettings = await getOrCreateStoreSettings();
    const { pickupPincode } = getPickupConfig(storeSettings);
    const flatRate = getEffectiveShippingCharge(storeSettings);

    // If Shiprocket isn't configured yet, return graceful fallback
    if (!isShiprocketConfigured() || !/^\d{6}$/.test(pickupPincode)) {
      return res.json({
        configured: false,
        serviceable: true,
        deliveryPincode: cleanPincode,
        rateSource: "flat",
        shippingCharge: flatRate,
        codAvailable: Boolean(storeSettings.codEnabled),
        estimatedDeliveryDate: "3-5 business days",
        couriers: [],
        message: "Standard delivery available to this pincode",
      });
    }

    let resolvedWeight = Number(weight) || 0;
    let resolvedValue = Number(declaredValue) || 0;
    let dims = {};

    if (productId && isValidObjectId(productId)) {
      const product = await Product.findById(productId).select("price weight dimensions");
      if (product) {
        const quantity = Math.max(Number(qty) || 1, 1);
        const unitWeight =
          Number.isFinite(Number(product.weight)) && Number(product.weight) > 0
            ? Number(product.weight)
            : storeSettings.defaultPackageWeight || 0.5;
        resolvedWeight = Math.max(unitWeight * quantity, 0.05);
        resolvedValue = resolvedValue || product.price * quantity;
        dims = {
          length:
            Number(product.dimensions?.length) > 0
              ? Number(product.dimensions.length)
              : storeSettings.defaultPackageLength || 15,
          breadth:
            Number(product.dimensions?.breadth) > 0
              ? Number(product.dimensions.breadth)
              : storeSettings.defaultPackageBreadth || 15,
          height:
            Number(product.dimensions?.height) > 0
              ? Number(product.dimensions.height)
              : storeSettings.defaultPackageHeight || 10,
        };
      }
    }

    if (!resolvedWeight || resolvedWeight <= 0) {
      resolvedWeight = storeSettings.defaultPackageWeight || 0.5;
    }

    const isCod = cod === "1" || cod === "true" || cod === true;
    const result = await checkServiceability({
      pickupPincode,
      deliveryPincode: cleanPincode,
      weight: resolvedWeight,
      cod: isCod,
      declaredValue: resolvedValue,
      ...dims,
    });

    const best = result.cheapestCourier || result.recommendedCourier;
    const useLiveRate = Boolean(storeSettings.useDynamicShiprocketRates && best);
    const shippingCharge = useLiveRate ? best.freightCharge : flatRate;

    return res.json({
      configured: true,
      serviceable: result.serviceable,
      deliveryPincode: cleanPincode,
      pickupPincode: result.pickupPincode,
      rateSource: useLiveRate ? "shiprocket" : "flat",
      shippingCharge,
      codAvailable:
        Boolean(storeSettings.codEnabled) &&
        result.couriers.some((c) => c.codAvailable),
      estimatedDeliveryDate: best?.etd || null,
      estimatedDeliveryDays: best?.estimatedDeliveryDays || null,
      recommendedCourier: result.recommendedCourier,
      cheapestCourier: result.cheapestCourier,
      fastestCourier: result.fastestCourier,
      couriers: result.couriers.slice(0, 8),
    });
  } catch (error) {
    console.error("Shiprocket getServiceability error:", error.message);
    res.status(error.statusCode || 500).json({
      message: error.message || "Failed to check delivery serviceability",
    });
  }
};

/* =========================================================
   USER: FETCH CHECKOUT COURIER RATES FOR CART OR DIRECT BUY
   POST /api/shiprocket/checkout-rates
   Body: { pincode, paymentMethod?, orderItems?, selectedCourierId? }
========================================================= */
export const getCheckoutRates = async (req, res) => {
  try {
    const {
      pincode,
      paymentMethod = "Razorpay",
      orderItems: directItems,
      selectedCourierId,
    } = req.body;

    const cleanPincode = String(pincode || "").trim();
    const storeSettings = await getOrCreateStoreSettings();
    const isCod = String(paymentMethod).toLowerCase() === "cod";

    let items = [];
    if (Array.isArray(directItems) && directItems.length > 0) {
      items = directItems.map((item) => ({
        product: item.product?._id || item.product || item._id,
        quantity: Number(item.qty || item.quantity || 1),
        price: Number(item.price || 0),
      }));
    } else if (req.user?._id) {
      const cart = await Cart.findOne({ user: req.user._id }).populate("items.product");
      if (cart?.items?.length) {
        items = cart.items.map((item) => ({
          product: item.product?._id || item.product,
          quantity: Number(item.quantity || 1),
          price: Number(item.price || item.product?.price || 0),
        }));
      }
    }

    const declaredValue = items.reduce((s, i) => s + i.price * i.quantity, 0);

    const resolved = await resolveShippingRate({
      deliveryPincode: cleanPincode,
      orderItems: items,
      cod: isCod,
      declaredValue,
      selectedCourierId,
      storeSettings,
    });

    res.json({
      serviceable: resolved.serviceable,
      rateSource: resolved.rateSource,
      shippingCharge: resolved.shippingCharge,
      codCharge: isCod ? getEffectiveCodCharge(storeSettings) : 0,
      codEnabled: Boolean(storeSettings.codEnabled),
      selectedCourier: resolved.courier,
      couriers: (resolved.couriers || []).slice(0, 8),
      fallbackReason: resolved.fallbackReason || null,
      metrics: resolved.metrics || null,
    });
  } catch (error) {
    console.error("Shiprocket getCheckoutRates error:", error.message);
    res.status(500).json({ message: error.message || "Failed to fetch shipping rates" });
  }
};

/* =========================================================
   USER / ADMIN: LIVE TRACKING FOR AN ORDER
   GET /api/shiprocket/track/:orderId
========================================================= */
export const trackOrderShipment = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const isOwner = String(order.user) === String(req.user._id);
    const isAdminUser = req.user?.role === "admin";
    if (!isOwner && !isAdminUser) {
      return res.status(403).json({ message: "Not authorized to track this order" });
    }

    const result = await fetchLiveTrackingForOrder(order);

    if (result.synced && order.shiprocket?.status) {
      const mapped = mapShiprocketStatusToOrderStatus(
        order.shiprocket.status,
        order.shiprocket.statusCode
      );
      await applyShiprocketOrderStatusSync(order, mapped);
    }

    res.json({
      orderId: order._id,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      synced: result.synced,
      message: result.message || (result.synced ? "Live tracking updated" : undefined),
      shiprocket: order.shiprocket,
    });
  } catch (error) {
    console.error("Shiprocket trackOrderShipment error:", error.message);
    res.status(error.statusCode || 500).json({
      message: error.message || "Failed to fetch live tracking",
    });
  }
};

/* =========================================================
   WEBHOOK: SHIPROCKET REAL-TIME STATUS UPDATES
   POST /api/shiprocket/webhook
========================================================= */
export const handleShiprocketWebhook = async (req, res) => {
  try {
    const configuredSecret = process.env.SHIPROCKET_WEBHOOK_SECRET?.trim();
    if (configuredSecret) {
      const incomingSecret =
        req.headers["x-api-key"] ||
        req.headers["x-shiprocket-secret"] ||
        req.query?.secret;

      if (incomingSecret !== configuredSecret) {
        return res.status(401).json({ message: "Invalid webhook secret" });
      }
    }

    const payload = req.body || {};
    const awb = payload.awb || payload.awb_code || null;
    const srOrderId = payload.sr_order_id ? Number(payload.sr_order_id) : null;
    const shipmentId = payload.shipment_id ? Number(payload.shipment_id) : null;
    const channelOrderId = payload.order_id ? String(payload.order_id) : null;

    const queryOr = [];
    if (awb) queryOr.push({ "shiprocket.awbCode": awb });
    if (shipmentId) queryOr.push({ "shiprocket.shipmentId": shipmentId });
    if (srOrderId) queryOr.push({ "shiprocket.shiprocketOrderId": srOrderId });
    if (channelOrderId) queryOr.push({ "shiprocket.channelOrderId": channelOrderId });

    if (queryOr.length === 0) {
      return res.status(200).json({ received: true, matched: false, reason: "No order identifier" });
    }

    const order = await Order.findOne({ $or: queryOr });
    if (!order) {
      return res.status(200).json({ received: true, matched: false, reason: "Order not found" });
    }

    const currentStatus =
      payload.current_status || payload.shipment_status || order.shiprocket?.status || null;
    const currentStatusId =
      payload.current_status_id ?? payload.shipment_status_id ?? order.shiprocket?.statusCode ?? null;

    order.shiprocket = {
      ...(order.shiprocket?.toObject?.() || order.shiprocket || {}),
      awbCode: awb || order.shiprocket?.awbCode || null,
      shiprocketOrderId: srOrderId || order.shiprocket?.shiprocketOrderId || null,
      shipmentId: shipmentId || order.shiprocket?.shipmentId || null,
      courierName: payload.courier_name || order.shiprocket?.courierName || null,
      estimatedDeliveryDate: payload.etd || order.shiprocket?.estimatedDeliveryDate || null,
      status: currentStatus ? String(currentStatus) : order.shiprocket?.status || null,
      statusCode:
        currentStatusId !== null && !Number.isNaN(Number(currentStatusId))
          ? Number(currentStatusId)
          : order.shiprocket?.statusCode || null,
      trackingUrl:
        (awb ? `https://shiprocket.co/tracking/${awb}` : null) ||
        order.shiprocket?.trackingUrl ||
        null,
      lastSyncedAt: new Date(),
      lastError: null,
    };

    if (Array.isArray(payload.scans) && payload.scans.length > 0) {
      order.shiprocket.trackingHistory = payload.scans.map((scan) => ({
        status: scan["sr-status-label"] || scan.status || "",
        activity: scan.activity || scan.status || "",
        location: scan.location || "",
        date: scan.date || "",
      }));
    }

    await order.save();

    const mappedStatus = mapShiprocketStatusToOrderStatus(currentStatus, currentStatusId);
    const statusChanged = await applyShiprocketOrderStatusSync(order, mappedStatus);

    return res.status(200).json({
      received: true,
      matched: true,
      orderId: order._id,
      shiprocketStatus: order.shiprocket.status,
      orderStatus: order.orderStatus,
      statusChanged,
    });
  } catch (error) {
    console.error("Shiprocket webhook error:", error);
    return res.status(500).json({ message: error.message || "Webhook processing failed" });
  }
};

/* =========================================================
   ADMIN: SHIPROCKET CONNECTION STATUS & PICKUP LOCATIONS
   GET /api/shiprocket/admin/status
========================================================= */
export const getShiprocketStatus = async (req, res) => {
  try {
    const storeSettings = await getOrCreateStoreSettings();
    const { pickupLocation, pickupPincode } = getPickupConfig(storeSettings);
    const configured = isShiprocketConfigured();

    let connected = false;
    let locations = [];
    let connectionError = null;

    if (configured) {
      try {
        const result = await getPickupLocations();
        connected = true;
        locations = result.locations || [];
      } catch (err) {
        connectionError = err.message;
      }
    }

    res.json({
      configured,
      connected,
      connectionError,
      pickupLocation,
      pickupPincode,
      webhookSecretConfigured: Boolean(process.env.SHIPROCKET_WEBHOOK_SECRET?.trim()),
      locations,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* =========================================================
   ADMIN: CREATE OR RETRY SHIPROCKET ORDER
   POST /api/shiprocket/admin/orders/:orderId/create
========================================================= */
export const adminCreateShiprocketOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId).populate("user", "name email phone");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.orderStatus === "cancelled") {
      return res.status(400).json({ message: "Cannot ship a cancelled order" });
    }

    const result = await createShiprocketOrder(order, { silent: false });
    res.json({
      message: result.alreadyCreated
        ? "Order is already synced with Shiprocket"
        : "Order pushed to Shiprocket successfully",
      order: result.order,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to push order to Shiprocket",
    });
  }
};

/* =========================================================
   ADMIN: GET SERVICEABLE COURIERS FOR AN ORDER
   GET /api/shiprocket/admin/orders/:orderId/couriers
========================================================= */
export const adminGetOrderCouriers = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const storeSettings = await getOrCreateStoreSettings();
    const { pickupPincode } = getPickupConfig(storeSettings);
    const metrics = await calculatePackageMetrics(order.orderItems, storeSettings);
    const isCod = (order.paymentMethod || "").toLowerCase() === "cod";

    const result = await checkServiceability({
      pickupPincode,
      deliveryPincode: order.shippingAddress?.pincode,
      weight: metrics.weight,
      cod: isCod,
      declaredValue: order.totalAmount,
      length: metrics.length,
      breadth: metrics.breadth,
      height: metrics.height,
    });

    res.json({
      ...result,
      metrics: {
        weight: metrics.weight,
        length: metrics.length,
        breadth: metrics.breadth,
        height: metrics.height,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to load couriers for order",
    });
  }
};

/* =========================================================
   ADMIN: ASSIGN AWB (COURIER) TO SHIPMENT
   POST /api/shiprocket/admin/orders/:orderId/assign-awb
   Body: { courierId?, schedulePickup? }
========================================================= */
export const adminAssignAwb = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { courierId, schedulePickup = false } = req.body || {};

    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId).populate("user", "name email phone");
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (!order.shiprocket?.shipmentId) {
      await createShiprocketOrder(order, { silent: false });
    }

    const awbResult = await assignAwbToShipment(order, courierId);
    let finalOrder = awbResult.order;

    if (schedulePickup) {
      const pickupResult = await schedulePickupForShipment(finalOrder);
      finalOrder = pickupResult.order;
    }

    res.json({
      message: schedulePickup
        ? "AWB assigned & pickup scheduled successfully"
        : "AWB assigned successfully",
      order: finalOrder,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to assign AWB",
    });
  }
};

/* =========================================================
   ADMIN: SCHEDULE PICKUP
   POST /api/shiprocket/admin/orders/:orderId/pickup
========================================================= */
export const adminSchedulePickup = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const result = await schedulePickupForShipment(order);
    res.json({
      message: "Pickup scheduled successfully",
      order: result.order,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to schedule pickup",
    });
  }
};

/* =========================================================
   ADMIN: GENERATE SHIPPING LABEL
   POST /api/shiprocket/admin/orders/:orderId/label
========================================================= */
export const adminGenerateLabel = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const result = await generateLabelForShipment(order);
    res.json({
      message: "Shipping label generated",
      labelUrl: result.labelUrl,
      order: result.order,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to generate shipping label",
    });
  }
};

/* =========================================================
   ADMIN: GENERATE MANIFEST
   POST /api/shiprocket/admin/orders/:orderId/manifest
========================================================= */
export const adminGenerateManifest = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const result = await generateManifestForShipment(order);
    res.json({
      message: "Manifest generated",
      manifestUrl: result.manifestUrl,
      order: result.order,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to generate manifest",
    });
  }
};

/* =========================================================
   ADMIN: CANCEL SHIPROCKET SHIPMENT
   POST /api/shiprocket/admin/orders/:orderId/cancel
========================================================= */
export const adminCancelShipment = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!isValidObjectId(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    const result = await cancelShiprocketShipment(order, { silent: false });
    res.json({
      message: "Shiprocket shipment cancelled",
      order: result.order,
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({
      message: error.message || "Failed to cancel Shiprocket shipment",
    });
  }
};
