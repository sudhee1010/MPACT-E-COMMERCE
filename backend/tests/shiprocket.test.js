import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import Order from "../models/Order.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import StoreSettings from "../models/StoreSettings.js";
import {
  __setHttpClientForTests,
  __resetTokenCacheForTests,
  checkServiceability,
  resolveShippingRate,
  calculatePackageMetrics,
  buildShiprocketOrderPayload,
  createShiprocketOrder,
  assignAwbToShipment,
  schedulePickupForShipment,
  generateLabelForShipment,
  generateManifestForShipment,
  fetchLiveTrackingForOrder,
  mapShiprocketStatusToOrderStatus,
} from "../services/shiprocketService.js";
import {
  handleShiprocketWebhook,
  getServiceability,
  adminAssignAwb,
} from "../controllers/shiprocketController.js";
import { createProduct, updateProduct } from "../controllers/productController.js";

let mongoServer;
const savedEnv = {};

const createMockRes = () => {
  let statusCode = 200;
  return {
    statusCode,
    payload: null,
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      this.statusCode = statusCode;
      this.payload = data;
      return this;
    },
  };
};

test.before(async () => {
  for (const key of [
    "SHIPROCKET_EMAIL",
    "SHIPROCKET_PASSWORD",
    "SHIPROCKET_PICKUP_PINCODE",
    "SHIPROCKET_PICKUP_LOCATION",
    "SHIPROCKET_WEBHOOK_SECRET",
  ]) {
    savedEnv[key] = process.env[key];
  }

  mongoose.set("strictQuery", false);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

test.after(async () => {
  __setHttpClientForTests(null);
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  await Order.deleteMany({});
  await Product.deleteMany({});
  await Category.deleteMany({});
  await StoreSettings.deleteMany({});
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  __resetTokenCacheForTests();
  __setHttpClientForTests(null);
  await Order.deleteMany({});
  await Product.deleteMany({});
  await Category.deleteMany({});
  await StoreSettings.deleteMany({});

  process.env.SHIPROCKET_EMAIL = "api@mpact.fit";
  process.env.SHIPROCKET_PASSWORD = "test-password";
  process.env.SHIPROCKET_PICKUP_PINCODE = "682001";
  process.env.SHIPROCKET_PICKUP_LOCATION = "Primary";
  process.env.SHIPROCKET_WEBHOOK_SECRET = "whsec_test_123";
});

test("serviceability normalizes couriers and dynamic rate resolver picks selected or recommended courier", async () => {
  let loginCalls = 0;
  __setHttpClientForTests({
    async post(url) {
      if (url === "/auth/login") {
        loginCalls += 1;
        return { data: { token: "sr-jwt-token" } };
      }
      throw new Error(`Unexpected POST ${url}`);
    },
    async request({ url }) {
      if (url === "/courier/serviceability/") {
        return {
          data: {
            status: 200,
            data: {
              recommended_courier_company_id: 22,
              available_courier_companies: [
                {
                  courier_company_id: 11,
                  courier_name: "Delhivery Surface",
                  freight_charge: 55,
                  cod_charges: 30,
                  rate: 55,
                  etd: "Jan 04, 2027",
                  estimated_delivery_days: 5,
                  rating: 4.1,
                  is_surface: true,
                  cod: 1,
                },
                {
                  courier_company_id: 22,
                  courier_name: "BlueDart Air",
                  freight_charge: 89,
                  cod_charges: 40,
                  rate: 89,
                  etd: "Jan 02, 2027",
                  estimated_delivery_days: 3,
                  rating: 4.7,
                  is_surface: false,
                  cod: 1,
                },
              ],
            },
          },
        };
      }
      throw new Error(`Unexpected request ${url}`);
    },
  });

  const result = await checkServiceability({
    deliveryPincode: "560001",
    weight: 1,
    cod: false,
  });

  assert.equal(result.serviceable, true);
  assert.equal(result.couriers.length, 2);
  assert.equal(result.recommendedCourier.courierCompanyId, 22);
  assert.equal(result.cheapestCourier.courierCompanyId, 11);
  assert.equal(result.fastestCourier.courierCompanyId, 22);

  // Dynamic shipping rate picks the lowest-rate (cheapest) courier by default
  const defaultRate = await resolveShippingRate({
    deliveryPincode: "560001",
    orderItems: [],
    cod: false,
  });
  assert.equal(defaultRate.rateSource, "shiprocket");
  assert.equal(defaultRate.shippingCharge, 55);
  assert.equal(defaultRate.courier.courierName, "Delhivery Surface");

  // Even if flat shippingChargeEnabled is OFF, dynamic Shiprocket rates STILL work when useDynamicShiprocketRates is ON
  await StoreSettings.findOneAndUpdate(
    { key: "default" },
    { shippingChargeEnabled: false, useDynamicShiprocketRates: true },
    { upsert: true }
  );
  const dynamicWithFlatOff = await resolveShippingRate({
    deliveryPincode: "560001",
    orderItems: [],
    cod: false,
  });
  assert.equal(dynamicWithFlatOff.rateSource, "shiprocket");
  assert.equal(dynamicWithFlatOff.shippingCharge, 55);

  // Picking a specific courier returns that courier's exact freight charge
  const chosenRate = await resolveShippingRate({
    deliveryPincode: "560001",
    orderItems: [],
    cod: false,
    selectedCourierId: 22,
  });
  assert.equal(chosenRate.shippingCharge, 89);
  assert.equal(chosenRate.courier.courierName, "BlueDart Air");

  // Token was cached across all three API calls
  assert.equal(loginCalls, 1);
});

test("resolveShippingRate falls back to flat StoreSettings charge when Shiprocket is not configured", async () => {
  delete process.env.SHIPROCKET_EMAIL;
  delete process.env.SHIPROCKET_PASSWORD;

  await StoreSettings.create({
    key: "default",
    shippingChargeEnabled: true,
    shippingCharge: 60,
    useDynamicShiprocketRates: true,
  });

  const rate = await resolveShippingRate({
    deliveryPincode: "560001",
    orderItems: [],
    cod: false,
  });

  assert.equal(rate.rateSource, "flat");
  assert.equal(rate.shippingCharge, 60);
  assert.equal(rate.fallbackReason, "shiprocket_not_configured");

  // Public serviceability endpoint also falls back cleanly
  const res = createMockRes();
  await getServiceability({ query: { pincode: "560001" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.serviceable, true);
  assert.equal(res.payload.shippingCharge, 60);
});

test("end-to-end Shiprocket fulfillment: create order, assign AWB, pickup, label, manifest, track", async () => {
  const category = await Category.create({ name: "Protein", slug: "protein" });
  const product = await Product.create({
    name: "Whey Isolate 1kg",
    category: category._id,
    originalPrice: 2500,
    price: 2000,
    countInStock: 10,
    sku: "WHEY-1KG",
    weight: 1.2,
    dimensions: { length: 20, breadth: 15, height: 25 },
  });

  let createdPayload = null;
  __setHttpClientForTests({
    async post(url) {
      if (url === "/auth/login") return { data: { token: "sr-token" } };
      throw new Error(`Unexpected POST ${url}`);
    },
    async request({ method, url, data }) {
      if (method === "post" && url === "/orders/create/adhoc") {
        createdPayload = data;
        return {
          data: {
            order_id: 900111,
            shipment_id: 800222,
            status: "NEW",
            status_code: 1,
          },
        };
      }
      if (method === "post" && url === "/courier/assign/awb") {
        return {
          data: {
            awb_assign_status: 1,
            response: {
              data: {
                awb_code: "AWB99887766",
                courier_company_id: 22,
                courier_name: "BlueDart Air",
              },
            },
          },
        };
      }
      if (method === "post" && url === "/courier/generate/pickup") {
        return {
          data: {
            pickup_status: 1,
            response: {
              pickup_scheduled_date: "2026-12-30 14:00:00",
              pickup_token_number: "PKP-456",
            },
          },
        };
      }
      if (method === "post" && url === "/courier/generate/label") {
        return { data: { label_created: 1, label_url: "https://sr.test/label.pdf" } };
      }
      if (method === "post" && url === "/manifests/generate") {
        return { data: { status: 1, manifest_url: "https://sr.test/manifest.pdf" } };
      }
      if (method === "get" && url.startsWith("/courier/track/awb/")) {
        return {
          data: {
            tracking_data: {
              shipment_status: 6,
              etd: "2027-01-02",
              track_url: "https://shiprocket.co/tracking/AWB99887766",
              shipment_track: [
                {
                  awb_code: "AWB99887766",
                  courier_name: "BlueDart Air",
                  current_status: "In Transit",
                },
              ],
              shipment_track_activities: [
                {
                  activity: "Arrived at Bengaluru Hub",
                  location: "Bengaluru, KA",
                  date: "2026-12-31 09:00",
                  status: "In Transit",
                },
              ],
            },
          },
        };
      }
      throw new Error(`Unexpected ${method} ${url}`);
    },
  });

  const order = await Order.create({
    user: new mongoose.Types.ObjectId(),
    orderItems: [
      {
        product: product._id,
        name: product.name,
        quantity: 2,
        price: 2000,
      },
    ],
    shippingAddress: {
      name: "Alvin Joseph",
      email: "alvin@example.com",
      address: "MG Road",
      address2: "Near Metro",
      city: "Kochi",
      state: "Kerala",
      pincode: "682016",
      phone: "9876543210",
    },
    paymentMethod: "COD",
    paymentStatus: "pending",
    orderStatus: "placed",
    subtotal: 4000,
    discount: 0,
    taxAmount: 200,
    shippingCharge: 89,
    codCharge: 30,
    totalAmount: 4319,
  });

  // 1. Create order in Shiprocket
  await createShiprocketOrder(order);
  assert.equal(order.shiprocket.shiprocketOrderId, 900111);
  assert.equal(order.shiprocket.shipmentId, 800222);
  assert.equal(createdPayload.billing_customer_name, "Alvin");
  assert.equal(createdPayload.billing_last_name, "Joseph");
  assert.equal(createdPayload.billing_state, "Kerala");
  assert.equal(createdPayload.weight, 2.4);
  assert.equal(createdPayload.order_items[0].sku, "WHEY-1KG");
  // Collectible amount check: sub_total + shipping + transaction - discount === totalAmount
  assert.equal(
    createdPayload.sub_total +
      createdPayload.shipping_charges +
      createdPayload.transaction_charges -
      createdPayload.total_discount,
    4319
  );

  // 2. Assign AWB
  await assignAwbToShipment(order, 22);
  assert.equal(order.shiprocket.awbCode, "AWB99887766");
  assert.equal(order.orderStatus, "packed");

  // 3. Schedule pickup
  await schedulePickupForShipment(order);
  assert.equal(order.shiprocket.pickupTokenNumber, "PKP-456");

  // 4. Label & Manifest
  const label = await generateLabelForShipment(order);
  assert.equal(label.labelUrl, "https://sr.test/label.pdf");
  const manifest = await generateManifestForShipment(order);
  assert.equal(manifest.manifestUrl, "https://sr.test/manifest.pdf");

  // 5. Live tracking
  const tracked = await fetchLiveTrackingForOrder(order);
  assert.equal(tracked.synced, true);
  assert.equal(order.shiprocket.status, "In Transit");
  assert.equal(order.shiprocket.trackingHistory.length, 1);
  assert.equal(order.shiprocket.trackingHistory[0].location, "Bengaluru, KA");
});

test("webhook enforces secret, updates status to shipped and delivered, and deducts stock once", async () => {
  const category = await Category.create({ name: "Bars", slug: "bars" });
  const product = await Product.create({
    name: "Protein Bar Pack",
    category: category._id,
    originalPrice: 600,
    price: 500,
    countInStock: 10,
  });

  const order = await Order.create({
    user: new mongoose.Types.ObjectId(),
    orderItems: [{ product: product._id, name: product.name, quantity: 3, price: 500 }],
    shippingAddress: {
      name: "Test User",
      address: "123 Street",
      city: "Kochi",
      state: "Kerala",
      pincode: "682001",
      phone: "9876543210",
    },
    paymentMethod: "COD",
    paymentStatus: "pending",
    orderStatus: "packed",
    subtotal: 1500,
    taxAmount: 75,
    shippingCharge: 40,
    totalAmount: 1615,
    shiprocket: {
      shiprocketOrderId: 55501,
      shipmentId: 66601,
      awbCode: "AWB_WH_001",
      status: "PICKUP_SCHEDULED",
    },
  });

  // Invalid secret rejected
  const badRes = createMockRes();
  await handleShiprocketWebhook(
    { headers: { "x-api-key": "wrong" }, body: { awb: "AWB_WH_001" } },
    badRes
  );
  assert.equal(badRes.statusCode, 401);

  // In Transit -> orderStatus becomes shipped
  const transitRes = createMockRes();
  await handleShiprocketWebhook(
    {
      headers: { "x-api-key": "whsec_test_123" },
      body: {
        awb: "AWB_WH_001",
        current_status: "In Transit",
        current_status_id: 18,
        courier_name: "Delhivery",
        scans: [{ activity: "Dispatched from Kochi", location: "Kochi", date: "2026-12-30" }],
      },
    },
    transitRes
  );
  assert.equal(transitRes.statusCode, 200);
  assert.equal(transitRes.payload.orderStatus, "shipped");

  // Delivered -> orderStatus becomes delivered, COD becomes paid, stock deducted from 10 to 7
  const deliveredRes = createMockRes();
  await handleShiprocketWebhook(
    {
      headers: { "x-api-key": "whsec_test_123" },
      body: {
        awb: "AWB_WH_001",
        current_status: "Delivered",
        current_status_id: 7,
      },
    },
    deliveredRes
  );
  assert.equal(deliveredRes.statusCode, 200);
  assert.equal(deliveredRes.payload.orderStatus, "delivered");

  const updatedOrder = await Order.findById(order._id);
  const updatedProduct = await Product.findById(product._id);
  assert.equal(updatedOrder.paymentStatus, "paid");
  assert.equal(updatedOrder.isStockReduced, true);
  assert.equal(updatedProduct.countInStock, 7);

  // Duplicate delivered webhook does NOT double-deduct stock
  const dupRes = createMockRes();
  await handleShiprocketWebhook(
    {
      headers: { "x-api-key": "whsec_test_123" },
      body: {
        awb: "AWB_WH_001",
        current_status: "Delivered",
        current_status_id: 7,
      },
    },
    dupRes
  );
  assert.equal(dupRes.statusCode, 200);
  const productAfterDup = await Product.findById(product._id);
  assert.equal(productAfterDup.countInStock, 7);
});

test("mapShiprocketStatusToOrderStatus handles key delivery states", () => {
  assert.equal(mapShiprocketStatusToOrderStatus("Delivered", 7), "delivered");
  assert.equal(mapShiprocketStatusToOrderStatus("Out For Delivery", 17), "shipped");
  assert.equal(mapShiprocketStatusToOrderStatus("In Transit", 18), "shipped");
  assert.equal(mapShiprocketStatusToOrderStatus("Pickup Scheduled", 3), "packed");
  assert.equal(mapShiprocketStatusToOrderStatus("RTO Delivered", 10), "returned");
  assert.equal(mapShiprocketStatusToOrderStatus("Canceled", 8), "cancelled");
});

test("Shiprocket escalates product weight/dimensions when set, and falls back to StoreSettings defaults when unspecified", async () => {
  const category = await Category.create({ name: "Nut Butter", slug: "nut-butter" });
  const settings = await StoreSettings.create({
    key: "default",
    defaultPackageWeight: 0.75,
    defaultPackageLength: 20,
    defaultPackageBreadth: 18,
    defaultPackageHeight: 14,
  });

  // 1. Product created WITH custom weight & dimensions (smaller than defaults to verify no inflation!)
  const createRes1 = createMockRes();
  await createProduct(
    {
      body: {
        name: "Mini Peanut Butter 250g",
        category: category._id,
        originalPrice: 250,
        price: 199,
        countInStock: 20,
        weight: 0.25,
        dimensions: { length: 10, breadth: 8, height: 6 },
      },
    },
    createRes1
  );
  assert.equal(createRes1.statusCode, 201);
  const customProduct = createRes1.payload;
  assert.equal(customProduct.weight, 0.25);
  assert.equal(customProduct.dimensions.length, 10);
  assert.equal(customProduct.dimensions.breadth, 8);
  assert.equal(customProduct.dimensions.height, 6);

  const customMetrics = await calculatePackageMetrics(
    [{ product: customProduct._id, quantity: 1 }],
    settings
  );
  assert.equal(customMetrics.weight, 0.25);
  assert.equal(customMetrics.length, 10);
  assert.equal(customMetrics.breadth, 8);
  assert.equal(customMetrics.height, 6);

  // 2. Product created WITHOUT weight or dimensions -> falls back to StoreSettings default package metrics
  const createRes2 = createMockRes();
  await createProduct(
    {
      body: {
        name: "Classic Peanut Butter (No Dims)",
        category: category._id,
        originalPrice: 400,
        price: 349,
        countInStock: 15,
      },
    },
    createRes2
  );
  assert.equal(createRes2.statusCode, 201);
  const defaultProduct = createRes2.payload;
  assert.equal(defaultProduct.weight, null);
  assert.equal(defaultProduct.dimensions.length, null);

  const fallbackMetrics = await calculatePackageMetrics(
    [{ product: defaultProduct._id, quantity: 2 }],
    settings
  );
  assert.equal(fallbackMetrics.weight, 1.5); // 0.75 * 2
  assert.equal(fallbackMetrics.length, 20);
  assert.equal(fallbackMetrics.breadth, 18);
  assert.equal(fallbackMetrics.height, 28); // 14 * 2

  // 3. Shiprocket adhoc order payload receives exact product weight/dimensions
  const order = await Order.create({
    user: new mongoose.Types.ObjectId(),
    orderItems: [
      { product: customProduct._id, name: customProduct.name, quantity: 2, price: 199 },
    ],
    shippingAddress: {
      name: "Test Buyer",
      email: "buyer@example.com",
      address: "MG Road",
      city: "Kochi",
      state: "Kerala",
      pincode: "682001",
      phone: "9876543210",
    },
    paymentMethod: "Razorpay",
    paymentStatus: "paid",
    orderStatus: "placed",
    subtotal: 398,
    taxAmount: 19.9,
    totalAmount: 417.9,
  });

  const srPayload = await buildShiprocketOrderPayload(order, settings);
  assert.equal(srPayload.weight, 0.5); // 0.25 * 2
  assert.equal(srPayload.length, 10);
  assert.equal(srPayload.breadth, 8);
  assert.equal(srPayload.height, 12); // 6 * 2

  // 4. Clearing product weight via updateProduct restores fallback cleanly; invalid values return 400
  const invalidRes = createMockRes();
  await updateProduct(
    { params: { id: customProduct._id }, body: { weight: 0.01 } },
    invalidRes
  );
  assert.equal(invalidRes.statusCode, 400);

  const clearRes = createMockRes();
  await updateProduct(
    {
      params: { id: customProduct._id },
      body: { weight: "", dimensions: { length: "", breadth: "", height: "" } },
    },
    clearRes
  );
  assert.equal(clearRes.statusCode, 200);
  assert.equal(clearRes.payload.weight, null);
  assert.equal(clearRes.payload.dimensions.length, null);

  const afterClearMetrics = await calculatePackageMetrics(
    [{ product: customProduct._id, quantity: 1 }],
    settings
  );
  assert.equal(afterClearMetrics.weight, 0.75);
  assert.equal(afterClearMetrics.length, 20);
  assert.equal(afterClearMetrics.breadth, 18);
  assert.equal(afterClearMetrics.height, 14);
});
