import axios from "axios";
import Address from "../models/Address.js";
import Product from "../models/Product.js";
import { formatOrderNumber } from "../utils/formatOrderId.js";
import {
  getOrCreateStoreSettings,
  getEffectiveShippingCharge,
} from "../controllers/storeSettingsController.js";

const DEFAULT_BASE_URL = "https://apiv2.shiprocket.in/v1/external";
const TOKEN_TTL_MS = 9 * 24 * 60 * 60 * 1000; // Shiprocket tokens last ~10 days; refresh after 9 days

let cachedToken = null;
let tokenExpiresAt = 0;
let customHttpClient = null;

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

export const __setHttpClientForTests = (client) => {
  customHttpClient = client;
  cachedToken = null;
  tokenExpiresAt = 0;
};

export const __resetTokenCacheForTests = () => {
  cachedToken = null;
  tokenExpiresAt = 0;
};

const getHttpClient = () => {
  if (customHttpClient) return customHttpClient;
  return axios.create({
    baseURL: process.env.SHIPROCKET_BASE_URL || DEFAULT_BASE_URL,
    timeout: 15000,
    headers: { "Content-Type": "application/json" },
  });
};

export const isShiprocketConfigured = () =>
  Boolean(process.env.SHIPROCKET_EMAIL?.trim() && process.env.SHIPROCKET_PASSWORD?.trim());

export const getPickupConfig = (storeSettings = null) => {
  const pickupPincode = String(
    storeSettings?.pickupPincode || process.env.SHIPROCKET_PICKUP_PINCODE || ""
  ).trim();
  const pickupLocation = String(
    storeSettings?.pickupLocation || process.env.SHIPROCKET_PICKUP_LOCATION || "Primary"
  ).trim();

  return { pickupPincode, pickupLocation };
};

export const authenticate = async (forceRefresh = false) => {
  if (!isShiprocketConfigured()) {
    throw new Error(
      "Shiprocket credentials are not configured. Set SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in backend/.env."
    );
  }

  if (!forceRefresh && cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const client = getHttpClient();
  const { data } = await client.post("/auth/login", {
    email: process.env.SHIPROCKET_EMAIL.trim(),
    password: process.env.SHIPROCKET_PASSWORD.trim(),
  });

  if (!data?.token) {
    throw new Error(data?.message || "Failed to obtain Shiprocket authentication token");
  }

  cachedToken = data.token;
  tokenExpiresAt = Date.now() + TOKEN_TTL_MS;
  return cachedToken;
};

const shiprocketRequest = async (method, url, { data, params } = {}, retryOnAuth = true) => {
  const token = await authenticate(false);
  const client = getHttpClient();

  try {
    const response = await client.request({
      method,
      url,
      data,
      params,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 401 && retryOnAuth) {
      await authenticate(true);
      return shiprocketRequest(method, url, { data, params }, false);
    }

    const apiMsg =
      error.response?.data?.message ||
      error.response?.data?.errors?.[0] ||
      (typeof error.response?.data === "string" ? error.response.data : null) ||
      error.message;

    const err = new Error(apiMsg || "Shiprocket API request failed");
    err.statusCode = status || 502;
    err.details = error.response?.data;
    throw err;
  }
};

/**
 * Computes package weight (kg) and dimensions (cm) for a list of order items.
 */
export const calculatePackageMetrics = async (orderItems = [], storeSettings = null) => {
  const settings = storeSettings || (await getOrCreateStoreSettings());
  const defaultWeight = Math.max(Number(settings?.defaultPackageWeight || 0.5), 0.05);
  const defaultLength = Math.max(Number(settings?.defaultPackageLength || 15), 1);
  const defaultBreadth = Math.max(Number(settings?.defaultPackageBreadth || 15), 1);
  const defaultHeight = Math.max(Number(settings?.defaultPackageHeight || 10), 1);

  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    return {
      weight: defaultWeight,
      length: defaultLength,
      breadth: defaultBreadth,
      height: defaultHeight,
      productMap: new Map(),
    };
  }

  const productIds = orderItems
    .map((item) => item.product?._id || item.product)
    .filter(Boolean);

  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds } }).select("name sku weight dimensions")
    : [];

  const productMap = new Map(products.map((p) => [String(p._id), p]));

  let totalWeight = 0;
  let maxLength = 0;
  let maxBreadth = 0;
  let totalHeight = 0;

  for (const item of orderItems) {
    const qty = Math.max(Number(item.quantity || item.qty || 1), 1);
    const prod = productMap.get(String(item.product?._id || item.product));

    const prodWeight = Number(prod?.weight);
    const prodLength = Number(prod?.dimensions?.length);
    const prodBreadth = Number(prod?.dimensions?.breadth);
    const prodHeight = Number(prod?.dimensions?.height);

    const itemWeight =
      Number.isFinite(prodWeight) && prodWeight > 0
        ? Math.max(prodWeight, 0.05)
        : defaultWeight;
    const itemLength =
      Number.isFinite(prodLength) && prodLength > 0
        ? Math.max(prodLength, 1)
        : defaultLength;
    const itemBreadth =
      Number.isFinite(prodBreadth) && prodBreadth > 0
        ? Math.max(prodBreadth, 1)
        : defaultBreadth;
    const itemHeight =
      Number.isFinite(prodHeight) && prodHeight > 0
        ? Math.max(prodHeight, 1)
        : defaultHeight;

    totalWeight += itemWeight * qty;
    maxLength = Math.max(maxLength, itemLength);
    maxBreadth = Math.max(maxBreadth, itemBreadth);
    totalHeight += Math.min(itemHeight * qty, itemHeight * 4);
  }

  return {
    weight: round2(Math.max(totalWeight, 0.05)),
    length: Math.max(Math.round(maxLength || defaultLength), 1),
    breadth: Math.max(Math.round(maxBreadth || defaultBreadth), 1),
    height: Math.max(Math.round(Math.min(totalHeight || defaultHeight, 100)), 1),
    productMap,
  };
};

/**
 * Normalizes Shiprocket serviceability courier list.
 */
const normalizeCouriers = (rawData, isCod) => {
  const companies = rawData?.data?.available_courier_companies || [];
  const recommendedId =
    rawData?.data?.recommended_courier_company_id ||
    rawData?.data?.shiprocket_recommended_courier_id ||
    null;

  const couriers = companies
    .map((c) => {
      const freightCharge = round2(Number(c.freight_charge ?? c.rate ?? 0));
      const codCharges = round2(Number(c.cod_charges ?? 0));
      const rate = round2(
        c.rate !== undefined && c.rate !== null
          ? Number(c.rate)
          : freightCharge + (isCod ? codCharges : 0)
      );
      const estimatedDeliveryDays = Number(c.estimated_delivery_days) || null;

      return {
        courierCompanyId: Number(c.courier_company_id),
        courierName: c.courier_name,
        rate,
        freightCharge,
        codCharges,
        etd: c.etd || null,
        estimatedDeliveryDays,
        rating: Number(c.rating || 0),
        isSurface: Boolean(c.is_surface),
        mode: c.is_surface ? "Surface" : "Air",
        codAvailable: Number(c.cod) === 1 || c.cod === true,
        isRecommended: recommendedId
          ? Number(c.courier_company_id) === Number(recommendedId)
          : false,
      };
    })
    .filter((c) => Number.isFinite(c.courierCompanyId) && Number.isFinite(c.rate));

  // Sort couriers by lowest shipping charge first (tie-break by fastest delivery)
  couriers.sort((a, b) => {
    const rateDiff = (a.freightCharge ?? a.rate) - (b.freightCharge ?? b.rate);
    if (rateDiff !== 0) return rateDiff;
    return (a.estimatedDeliveryDays ?? 999) - (b.estimatedDeliveryDays ?? 999);
  });

  const cheapestCourier = couriers.length ? couriers[0] : null;
  const fastestCourier = couriers.length
    ? [...couriers].sort(
        (a, b) => (a.estimatedDeliveryDays ?? 999) - (b.estimatedDeliveryDays ?? 999)
      )[0]
    : null;
  const recommendedCourier = couriers.find((c) => c.isRecommended) || cheapestCourier;

  return {
    serviceable: couriers.length > 0,
    couriers,
    recommendedCourier,
    cheapestCourier,
    fastestCourier,
  };
};

/**
 * Checks courier serviceability & live rates between pickup and delivery pincodes.
 */
export const checkServiceability = async ({
  pickupPincode,
  deliveryPincode,
  weight = 0.5,
  cod = false,
  declaredValue,
  length,
  breadth,
  height,
}) => {
  const cleanDelivery = String(deliveryPincode || "").trim();
  if (!/^\d{6}$/.test(cleanDelivery)) {
    throw new Error("Please enter a valid 6-digit delivery pincode");
  }

  const storeSettings = await getOrCreateStoreSettings();
  const { pickupPincode: configuredPickup } = getPickupConfig(storeSettings);
  const resolvedPickup = String(pickupPincode || configuredPickup || "").trim();

  if (!/^\d{6}$/.test(resolvedPickup)) {
    throw new Error(
      "Pickup pincode is not configured. Set SHIPROCKET_PICKUP_PINCODE in backend/.env or Admin Settings."
    );
  }

  const isCod = Boolean(cod);
  const params = {
    pickup_postcode: resolvedPickup,
    delivery_postcode: cleanDelivery,
    weight: Math.max(Number(weight) || 0.5, 0.1),
    cod: isCod ? 1 : 0,
  };

  if (declaredValue && Number(declaredValue) > 0) {
    params.declared_value = Math.round(Number(declaredValue));
  }
  if (length) params.length = Math.round(Number(length));
  if (breadth) params.breadth = Math.round(Number(breadth));
  if (height) params.height = Math.round(Number(height));

  const rawData = await shiprocketRequest("get", "/courier/serviceability/", { params });
  const normalized = normalizeCouriers(rawData, isCod);

  return {
    pickupPincode: resolvedPickup,
    deliveryPincode: cleanDelivery,
    weight: params.weight,
    cod: isCod,
    ...normalized,
  };
};

/**
 * Resolves shipping charge for checkout/order creation.
 * - If Shiprocket is configured & useDynamicShiprocketRates is enabled & valid pincode provided => fetches live rate
 *   (works independently of flat shippingChargeEnabled toggle).
 * - Otherwise => falls back cleanly to StoreSettings flat rate (or FREE 0 if flat shippingChargeEnabled is OFF).
 */
export const resolveShippingRate = async ({
  deliveryPincode,
  orderItems = [],
  cod = false,
  declaredValue = 0,
  selectedCourierId = null,
  storeSettings = null,
}) => {
  const settings = storeSettings || (await getOrCreateStoreSettings());
  const flatRate = getEffectiveShippingCharge(settings);

  const { pickupPincode } = getPickupConfig(settings);
  const cleanDelivery = String(deliveryPincode || "").trim();

  if (
    !settings.useDynamicShiprocketRates ||
    !isShiprocketConfigured() ||
    !/^\d{6}$/.test(pickupPincode) ||
    !/^\d{6}$/.test(cleanDelivery)
  ) {
    return {
      shippingCharge: flatRate,
      rateSource: "flat",
      courier: null,
      couriers: [],
      serviceable: true,
      fallbackReason: !settings.useDynamicShiprocketRates
        ? "dynamic_rates_disabled"
        : !isShiprocketConfigured()
        ? "shiprocket_not_configured"
        : !/^\d{6}$/.test(pickupPincode)
        ? "pickup_pincode_missing"
        : "invalid_delivery_pincode",
    };
  }

  try {
    const metrics = await calculatePackageMetrics(orderItems, settings);
    const serviceability = await checkServiceability({
      pickupPincode,
      deliveryPincode: cleanDelivery,
      weight: metrics.weight,
      cod,
      declaredValue,
      length: metrics.length,
      breadth: metrics.breadth,
      height: metrics.height,
    });

    if (!serviceability.serviceable || serviceability.couriers.length === 0) {
      return {
        shippingCharge: flatRate,
        rateSource: "flat",
        courier: null,
        couriers: [],
        serviceable: false,
        fallbackReason: "pincode_not_serviceable",
      };
    }

    let chosenCourier = null;
    if (selectedCourierId) {
      chosenCourier = serviceability.couriers.find(
        (c) => Number(c.courierCompanyId) === Number(selectedCourierId)
      );
    }
    if (!chosenCourier) {
      // Default to the lowest-cost delivery partner
      chosenCourier = serviceability.cheapestCourier || serviceability.couriers[0];
    }

    // Use freightCharge as the shippingCharge so COD fee stays separately controlled by StoreSettings or courier COD fee
    // When payment is COD, Shiprocket's `rate` includes courier COD charge; for Prepaid `rate === freightCharge`.
    const shippingCharge = round2(chosenCourier.freightCharge ?? chosenCourier.rate);

    return {
      shippingCharge,
      rateSource: "shiprocket",
      courier: chosenCourier,
      couriers: serviceability.couriers,
      serviceable: true,
      metrics: {
        weight: metrics.weight,
        length: metrics.length,
        breadth: metrics.breadth,
        height: metrics.height,
      },
      fallbackReason: null,
    };
  } catch (error) {
    console.error("Shiprocket dynamic rate fallback to flat rate:", error.message);
    return {
      shippingCharge: flatRate,
      rateSource: "flat",
      courier: null,
      couriers: [],
      serviceable: true,
      fallbackReason: "shiprocket_api_error",
      error: error.message,
    };
  }
};

const formatShiprocketOrderDate = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const splitCustomerName = (fullName = "") => {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "Customer", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
};

const cleanIndianPhone = (phone = "") => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  return digits || "9999999999";
};

/**
 * Builds the Shiprocket /orders/create/adhoc payload from a local Order document.
 */
export const buildShiprocketOrderPayload = async (order, storeSettings = null) => {
  const settings = storeSettings || (await getOrCreateStoreSettings());
  const { pickupLocation } = getPickupConfig(settings);
  const metrics = await calculatePackageMetrics(order.orderItems, settings);

  // Pull fallback address from saved Address document if order.shippingAddress missed name/state/email
  let savedAddress = null;
  const userId = order.user?._id || order.user;
  if (
    userId &&
    (!order.shippingAddress?.state ||
      !order.shippingAddress?.name ||
      !order.shippingAddress?.email)
  ) {
    savedAddress = await Address.findOne({ userId });
  }

  const fullName =
    order.shippingAddress?.name ||
    savedAddress?.fullName ||
    order.user?.name ||
    "MPACT Customer";
  const { firstName, lastName } = splitCustomerName(fullName);

  const email =
    order.shippingAddress?.email ||
    savedAddress?.email ||
    order.user?.email ||
    "orders@mpact.fit";

  const phone = cleanIndianPhone(
    order.shippingAddress?.phone || savedAddress?.phoneNumber || order.user?.phone
  );

  const address1 =
    order.shippingAddress?.address || savedAddress?.addressLine1 || "Address not provided";
  const address2 = order.shippingAddress?.address2 || savedAddress?.addressLine2 || "";
  const city = order.shippingAddress?.city || savedAddress?.city || "City";
  const state = order.shippingAddress?.state || savedAddress?.state || "Kerala";
  const pincode = String(
    order.shippingAddress?.pincode || savedAddress?.pincode || ""
  ).trim();

  if (!/^\d{6}$/.test(pincode)) {
    throw new Error("Order is missing a valid 6-digit shipping pincode");
  }

  const isCod = (order.paymentMethod || "").toLowerCase() === "cod";
  const channelOrderId =
    order.shiprocket?.channelOrderId || `MPACT-${formatOrderNumber(order)}`;

  // Ensure Shiprocket collectible amount (sub_total + shipping + transaction - discount)
  // equals the remaining delivery balance for COD orders (excluding any COD fee already paid upfront via Razorpay).
  const shippingCharges = round2(order.shippingCharge || 0);
  const codFeeAlreadyPaidUpfront =
    isCod && order.codFeePayment?.status === "paid";
  const codCharges = isCod && !codFeeAlreadyPaidUpfront ? round2(order.codCharge || 0) : 0;
  const totalDiscount = round2(order.discount || 0);
  const itemsSubtotal = round2(
    order.subtotal ||
      (order.orderItems || []).reduce((sum, i) => sum + Number(i.price) * Number(i.quantity), 0)
  );
  const taxAmount = round2(order.taxAmount || 0);
  const subTotal = round2(itemsSubtotal + taxAmount);

  const rawItemsTotal = Math.max(itemsSubtotal, 1);
  const order_items = (order.orderItems || []).map((item, idx) => {
    const prod = metrics.productMap.get(String(item.product?._id || item.product));
    const sku =
      prod?.sku ||
      `MPACT-${String(item.product?._id || item.product || idx).slice(-6).toUpperCase()}`;
    const lineShare = (Number(item.price) * Number(item.quantity)) / rawItemsTotal;
    const perUnitTax = round2((taxAmount * lineShare) / Math.max(Number(item.quantity || 1), 1));
    return {
      name: item.name || prod?.name || "MPACT Product",
      sku,
      units: Math.max(Number(item.quantity || 1), 1),
      selling_price: round2(Number(item.price) + perUnitTax),
      discount: 0,
      tax: 0,
      hsn: "",
    };
  });

  return {
    order_id: channelOrderId,
    order_date: formatShiprocketOrderDate(order.createdAt || new Date()),
    pickup_location: pickupLocation || "Primary",
    comment: `MPACT Order #${formatOrderNumber(order)}`,
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: address1,
    billing_address_2: address2,
    billing_city: city,
    billing_pincode: pincode,
    billing_state: state,
    billing_country: "India",
    billing_email: email,
    billing_phone: phone,
    shipping_is_billing: true,
    order_items,
    payment_method: isCod ? "COD" : "Prepaid",
    shipping_charges: shippingCharges,
    giftwrap_charges: 0,
    transaction_charges: codCharges,
    total_discount: totalDiscount,
    sub_total: subTotal,
    length: metrics.length,
    breadth: metrics.breadth,
    height: metrics.height,
    weight: metrics.weight,
  };
};

/**
 * Pushes an order to Shiprocket and saves shiprocketOrderId & shipmentId onto Order.
 * When `silent` is true (e.g. during checkout auto-sync), errors are recorded on order.shiprocket.lastError
 * without failing the checkout response.
 */
export const createShiprocketOrder = async (order, { silent = false } = {}) => {
  if (!order) throw new Error("Order is required");

  // Already pushed to Shiprocket
  if (order.shiprocket?.shiprocketOrderId && order.shiprocket?.shipmentId) {
    return {
      alreadyCreated: true,
      shiprocketOrderId: order.shiprocket.shiprocketOrderId,
      shipmentId: order.shiprocket.shipmentId,
      order,
    };
  }

  if (!isShiprocketConfigured()) {
    const msg = "Shiprocket credentials not configured";
    if (silent) {
      order.shiprocket = {
        ...(order.shiprocket?.toObject?.() || order.shiprocket || {}),
        status: "NOT_CONFIGURED",
        lastError: msg,
        lastSyncedAt: new Date(),
      };
      await order.save();
      return { skipped: true, reason: msg, order };
    }
    throw new Error(msg);
  }

  try {
    const payload = await buildShiprocketOrderPayload(order);
    const data = await shiprocketRequest("post", "/orders/create/adhoc", { data: payload });

    const srOrderId = Number(data.order_id) || null;
    const shipmentId = Number(data.shipment_id) || null;

    if (!srOrderId && !shipmentId) {
      throw new Error(data?.message || "Shiprocket did not return an order or shipment ID");
    }

    order.shiprocket = {
      ...(order.shiprocket?.toObject?.() || order.shiprocket || {}),
      shiprocketOrderId: srOrderId,
      shipmentId,
      channelOrderId: payload.order_id,
      awbCode: data.awb_code || order.shiprocket?.awbCode || null,
      courierCompanyId: data.courier_company_id
        ? Number(data.courier_company_id)
        : order.shiprocket?.courierCompanyId || null,
      courierName: data.courier_name || order.shiprocket?.courierName || null,
      status: data.status || "NEW",
      statusCode: data.status_code ? Number(data.status_code) : 1,
      lastError: null,
      lastSyncedAt: new Date(),
    };

    await order.save();

    return {
      alreadyCreated: false,
      shiprocketOrderId: srOrderId,
      shipmentId,
      raw: data,
      order,
    };
  } catch (error) {
    console.error("Shiprocket createShiprocketOrder error:", error.message);

    order.shiprocket = {
      ...(order.shiprocket?.toObject?.() || order.shiprocket || {}),
      status: "FAILED",
      lastError: error.message,
      lastSyncedAt: new Date(),
    };
    await order.save();

    if (silent) {
      return { failed: true, error: error.message, order };
    }
    throw error;
  }
};

/**
 * Assigns an AWB (courier) to an existing Shiprocket shipment.
 */
export const assignAwbToShipment = async (order, courierId = null) => {
  if (!order.shiprocket?.shipmentId) {
    throw new Error("Push order to Shiprocket first before assigning AWB");
  }

  const payload = {
    shipment_id: order.shiprocket.shipmentId,
  };
  const resolvedCourierId = courierId || order.shiprocket.selectedCourierId;
  if (resolvedCourierId) {
    payload.courier_id = Number(resolvedCourierId);
  }

  const data = await shiprocketRequest("post", "/courier/assign/awb", { data: payload });

  if (data?.awb_assign_status === 0) {
    const errMsg =
      data?.response?.data?.awb_assign_error ||
      data?.message ||
      "Failed to assign AWB with Shiprocket";
    order.shiprocket.lastError = errMsg;
    order.shiprocket.lastSyncedAt = new Date();
    await order.save();
    throw new Error(errMsg);
  }

  const awbData = data?.response?.data || data || {};
  order.shiprocket.awbCode = awbData.awb_code || order.shiprocket.awbCode;
  order.shiprocket.courierCompanyId =
    Number(awbData.courier_company_id || resolvedCourierId) ||
    order.shiprocket.courierCompanyId;
  order.shiprocket.courierName =
    awbData.courier_name || order.shiprocket.courierName;
  order.shiprocket.status = "AWB_ASSIGNED";
  order.shiprocket.trackingUrl = order.shiprocket.awbCode
    ? `https://shiprocket.co/tracking/${order.shiprocket.awbCode}`
    : order.shiprocket.trackingUrl;
  order.shiprocket.lastError = null;
  order.shiprocket.lastSyncedAt = new Date();

  if (order.orderStatus === "placed" || order.orderStatus === "initiated") {
    order.orderStatus = "packed";
  }

  await order.save();
  return { raw: data, order };
};

/**
 * Schedules courier pickup for a Shiprocket shipment.
 */
export const schedulePickupForShipment = async (order) => {
  if (!order.shiprocket?.shipmentId) {
    throw new Error("Order has no Shiprocket shipment ID");
  }

  const data = await shiprocketRequest("post", "/courier/generate/pickup", {
    data: { shipment_id: [order.shiprocket.shipmentId] },
  });

  const pickupData = data?.response || data || {};
  order.shiprocket.pickupScheduledDate =
    pickupData.pickup_scheduled_date || new Date().toISOString();
  order.shiprocket.pickupTokenNumber =
    pickupData.pickup_token_number || order.shiprocket.pickupTokenNumber;
  order.shiprocket.status = "PICKUP_SCHEDULED";
  order.shiprocket.lastError = null;
  order.shiprocket.lastSyncedAt = new Date();

  if (order.orderStatus === "placed") {
    order.orderStatus = "packed";
  }

  await order.save();
  return { raw: data, order };
};

/**
 * Generates or fetches a printable shipping label PDF URL.
 */
export const generateLabelForShipment = async (order) => {
  if (!order.shiprocket?.shipmentId) {
    throw new Error("Order has no Shiprocket shipment ID");
  }

  const data = await shiprocketRequest("post", "/courier/generate/label", {
    data: { shipment_id: [order.shiprocket.shipmentId] },
  });

  const labelUrl = data?.label_url || data?.response?.label_url;
  if (!labelUrl) {
    throw new Error(data?.message || "Shiprocket did not return a label URL");
  }

  order.shiprocket.labelUrl = labelUrl;
  order.shiprocket.lastError = null;
  order.shiprocket.lastSyncedAt = new Date();
  await order.save();

  return { labelUrl, raw: data, order };
};

/**
 * Generates or prints a manifest PDF URL.
 */
export const generateManifestForShipment = async (order) => {
  if (!order.shiprocket?.shipmentId && !order.shiprocket?.shiprocketOrderId) {
    throw new Error("Order has no Shiprocket shipment ID");
  }

  let data;
  let manifestUrl = null;

  if (order.shiprocket.shipmentId) {
    try {
      data = await shiprocketRequest("post", "/manifests/generate", {
        data: { shipment_id: [order.shiprocket.shipmentId] },
      });
      manifestUrl = data?.manifest_url || data?.response?.manifest_url;
    } catch (err) {
      // Fallback to print manifest if already generated
      if (order.shiprocket.shiprocketOrderId) {
        data = await shiprocketRequest("post", "/manifests/print", {
          data: { order_ids: [order.shiprocket.shiprocketOrderId] },
        });
        manifestUrl = data?.manifest_url || data?.response?.manifest_url;
      } else {
        throw err;
      }
    }
  }

  if (!manifestUrl && order.shiprocket.shiprocketOrderId) {
    data = await shiprocketRequest("post", "/manifests/print", {
      data: { order_ids: [order.shiprocket.shiprocketOrderId] },
    });
    manifestUrl = data?.manifest_url || data?.response?.manifest_url;
  }

  if (!manifestUrl) {
    throw new Error(data?.message || "Shiprocket did not return a manifest URL");
  }

  order.shiprocket.manifestUrl = manifestUrl;
  order.shiprocket.lastError = null;
  order.shiprocket.lastSyncedAt = new Date();
  await order.save();

  return { manifestUrl, raw: data, order };
};

/**
 * Cancels a Shiprocket shipment / order.
 */
export const cancelShiprocketShipment = async (order, { silent = false } = {}) => {
  if (!order.shiprocket?.shiprocketOrderId && !order.shiprocket?.awbCode) {
    return { skipped: true, order };
  }

  if (!isShiprocketConfigured()) {
    if (silent) return { skipped: true, order };
    throw new Error("Shiprocket credentials are not configured");
  }

  try {
    if (order.shiprocket.awbCode) {
      await shiprocketRequest("post", "/orders/cancel/shipment/awbs", {
        data: { awbs: [order.shiprocket.awbCode] },
      });
    }

    if (order.shiprocket.shiprocketOrderId) {
      await shiprocketRequest("post", "/orders/cancel", {
        data: { ids: [order.shiprocket.shiprocketOrderId] },
      });
    }

    order.shiprocket.status = "CANCELLED";
    order.shiprocket.lastError = null;
    order.shiprocket.lastSyncedAt = new Date();
    await order.save();
    return { cancelled: true, order };
  } catch (error) {
    console.error("Shiprocket cancel error:", error.message);
    order.shiprocket.lastError = error.message;
    order.shiprocket.lastSyncedAt = new Date();
    await order.save();
    if (silent) return { failed: true, error: error.message, order };
    throw error;
  }
};

/**
 * Maps a Shiprocket status string or numeric status ID to MPACT's local orderStatus.
 */
export const mapShiprocketStatusToOrderStatus = (statusText = "", statusCode = null) => {
  const normalized = String(statusText || "").trim().toUpperCase();
  const code = statusCode !== null && statusCode !== undefined ? Number(statusCode) : null;

  // Delivered
  if (code === 7 || normalized === "DELIVERED") {
    return "delivered";
  }

  // RTO / Returned
  if (
    code === 9 ||
    code === 10 ||
    code === 14 ||
    normalized.includes("RTO DELIVERED") ||
    normalized.includes("RETURNED")
  ) {
    return "returned";
  }

  // Cancelled
  if (code === 8 || normalized === "CANCELED" || normalized === "CANCELLED") {
    return "cancelled";
  }

  // Shipped / In Transit / Out for Delivery / Picked Up / RTO In Transit
  if (
    [6, 17, 18, 19, 20, 21, 22, 38, 42].includes(code) ||
    normalized.includes("SHIPPED") ||
    normalized.includes("TRANSIT") ||
    normalized.includes("OUT FOR DELIVERY") ||
    normalized.includes("PICKED UP") ||
    normalized.includes("DISPATCHED") ||
    normalized.includes("REACHED AT DESTINATION") ||
    normalized.includes("RTO INITIATED")
  ) {
    return "shipped";
  }

  // Packed / Ready to ship / Pickup Scheduled / Manifested
  if (
    [2, 3, 4, 5, 15, 16].includes(code) ||
    normalized.includes("READY TO SHIP") ||
    normalized.includes("PICKUP") ||
    normalized.includes("MANIFEST") ||
    normalized.includes("AWB") ||
    normalized.includes("INVOICED")
  ) {
    return "packed";
  }

  return null;
};

/**
 * Fetches live tracking data from Shiprocket for an order and persists trackingHistory + status.
 */
export const fetchLiveTrackingForOrder = async (order) => {
  if (!order.shiprocket?.awbCode && !order.shiprocket?.shipmentId && !order.shiprocket?.channelOrderId) {
    return {
      synced: false,
      message: "Shipment has not been created in Shiprocket yet",
      tracking: order.shiprocket || null,
      order,
    };
  }

  if (!isShiprocketConfigured()) {
    return {
      synced: false,
      message: "Shiprocket credentials are not configured",
      tracking: order.shiprocket || null,
      order,
    };
  }

  let raw;
  if (order.shiprocket.awbCode) {
    raw = await shiprocketRequest("get", `/courier/track/awb/${encodeURIComponent(order.shiprocket.awbCode)}`);
  } else if (order.shiprocket.shipmentId) {
    raw = await shiprocketRequest("get", `/courier/track/shipment/${order.shiprocket.shipmentId}`);
  } else {
    raw = await shiprocketRequest("get", "/courier/track", {
      params: { order_id: order.shiprocket.channelOrderId },
    });
  }

  // Shiprocket tracking responses vary slightly between /awb, /shipment, and /track?order_id
  const trackingData =
    raw?.tracking_data ||
    raw?.[order.shiprocket.shipmentId]?.tracking_data ||
    (Array.isArray(raw) ? raw[0]?.tracking_data : null) ||
    {};

  const shipmentTrack = Array.isArray(trackingData.shipment_track)
    ? trackingData.shipment_track[0]
    : trackingData.shipment_track || {};

  const activities = Array.isArray(trackingData.shipment_track_activities)
    ? trackingData.shipment_track_activities
    : [];

  const currentStatus =
    shipmentTrack?.current_status ||
    trackingData?.shipment_status ||
    order.shiprocket.status;
  const statusCode =
    trackingData?.shipment_status !== undefined && !Number.isNaN(Number(trackingData.shipment_status))
      ? Number(trackingData.shipment_status)
      : order.shiprocket.statusCode;

  if (shipmentTrack?.awb_code) {
    order.shiprocket.awbCode = shipmentTrack.awb_code;
  }
  if (shipmentTrack?.courier_name) {
    order.shiprocket.courierName = shipmentTrack.courier_name;
  }
  if (trackingData?.etd || shipmentTrack?.edd) {
    order.shiprocket.estimatedDeliveryDate = trackingData.etd || shipmentTrack.edd;
  }
  if (trackingData?.track_url) {
    order.shiprocket.trackingUrl = trackingData.track_url;
  } else if (order.shiprocket.awbCode && !order.shiprocket.trackingUrl) {
    order.shiprocket.trackingUrl = `https://shiprocket.co/tracking/${order.shiprocket.awbCode}`;
  }

  if (currentStatus) {
    order.shiprocket.status = String(currentStatus);
  }
  if (statusCode !== null && statusCode !== undefined) {
    order.shiprocket.statusCode = statusCode;
  }

  if (activities.length > 0) {
    order.shiprocket.trackingHistory = activities.map((act) => ({
      status: act["sr-status-label"] || act.status || "",
      activity: act.activity || act.status || "",
      location: act.location || "",
      date: act.date || "",
    }));
  }

  order.shiprocket.lastSyncedAt = new Date();
  order.shiprocket.lastError = null;
  await order.save();

  return {
    synced: true,
    tracking: order.shiprocket,
    raw,
    order,
  };
};

/**
 * Lists configured pickup locations from the Shiprocket account (Admin settings helper).
 */
export const getPickupLocations = async () => {
  if (!isShiprocketConfigured()) {
    return { configured: false, locations: [] };
  }
  const data = await shiprocketRequest("get", "/settings/company/pickup");
  const locations = data?.data?.shipping_address || [];
  return {
    configured: true,
    locations: locations.map((loc) => ({
      id: loc.id,
      pickupLocation: loc.pickup_location,
      name: loc.name,
      city: loc.city,
      state: loc.state,
      pincode: loc.pin_code,
      phone: loc.phone,
      isPrimary: Boolean(loc.is_primary_location),
    })),
  };
};
