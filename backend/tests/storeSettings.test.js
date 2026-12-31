import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import StoreSettings from "../models/StoreSettings.js";
import Order from "../models/Order.js";
import {
  getStoreSettings,
  updateStoreSettings,
  getEffectiveShippingCharge,
  getEffectiveCodCharge,
} from "../controllers/storeSettingsController.js";
import { placeOrder } from "../controllers/orderController.js";

let mongoServer;

const createReqRes = (body = {}, user = null) => {
  let statusCode = 200;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      this.statusCode = statusCode;
      return this;
    },
    payload: null,
    statusCode,
  };
  return { req: { body, user }, res };
};

test.before(async () => {
  mongoose.set("strictQuery", false);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

test.after(async () => {
  await StoreSettings.deleteMany({});
  await Order.deleteMany({});
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  await StoreSettings.deleteMany({});
  await Order.deleteMany({});
});

test("returns default store settings and allows admin updates", async () => {
  const { req: getReq, res: getRes } = createReqRes();
  await getStoreSettings(getReq, getRes);

  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.payload.shippingChargeEnabled, true);
  assert.equal(getRes.payload.shippingCharge, 40);
  assert.equal(getRes.payload.codEnabled, true);
  assert.equal(getRes.payload.codCharge, 0);

  const { req: putReq, res: putRes } = createReqRes({
    shippingChargeEnabled: false,
    shippingCharge: 65,
    codEnabled: true,
    codCharge: 50,
  });
  await updateStoreSettings(putReq, putRes);

  assert.equal(putRes.statusCode, 200);
  assert.equal(putRes.payload.settings.shippingChargeEnabled, false);
  assert.equal(putRes.payload.settings.shippingCharge, 65);
  assert.equal(putRes.payload.settings.codEnabled, true);
  assert.equal(putRes.payload.settings.codCharge, 50);

  assert.equal(getEffectiveShippingCharge(putRes.payload.settings), 0);
  assert.equal(getEffectiveCodCharge(putRes.payload.settings), 50);
});

test("rejects negative shipping or COD amounts", async () => {
  const { req, res } = createReqRes({ shippingCharge: -10 });
  await updateStoreSettings(req, res);
  assert.equal(res.statusCode, 400);

  const { req: req2, res: res2 } = createReqRes({ codCharge: -5 });
  await updateStoreSettings(req2, res2);
  assert.equal(res2.statusCode, 400);
});

test("placeOrder enforces upfront COD fee payment when COD fee > 0, allows direct COD when fee = 0, and blocks COD when disabled", async () => {
  const userId = new mongoose.Types.ObjectId();
  const productId = new mongoose.Types.ObjectId();

  // 1. Shipping ON (₹75), COD ON with ₹50 fee -> direct placeOrder COD must be rejected (requires upfront Razorpay COD fee)
  await StoreSettings.create({
    key: "default",
    shippingChargeEnabled: true,
    shippingCharge: 75,
    codEnabled: true,
    codFeeType: "fixed",
    codCharge: 50,
    useDynamicShiprocketRates: false,
  });

  const { req: codWithFeeReq, res: codWithFeeRes } = createReqRes(
    {
      shippingAddress: { address: "123 St", city: "Kochi", pincode: "682001", phone: "9876543210" },
      paymentMethod: "COD",
      orderItems: [{ product: productId, name: "Protein", qty: 1, price: 100 }],
    },
    { _id: userId }
  );
  await placeOrder(codWithFeeReq, codWithFeeRes);
  assert.equal(codWithFeeRes.statusCode, 400);
  assert.equal(codWithFeeRes.payload.code, "COD_FEE_PAYMENT_REQUIRED");

  // 2. Shipping ON (₹75), COD ON with ₹0 fee -> direct COD succeeds
  await StoreSettings.findOneAndUpdate(
    { key: "default" },
    { codCharge: 0 }
  );

  const { req: codReq, res: codRes } = createReqRes(
    {
      shippingAddress: { address: "123 St", city: "Kochi", pincode: "682001", phone: "9876543210" },
      paymentMethod: "COD",
      orderItems: [{ product: productId, name: "Protein", qty: 1, price: 100 }],
    },
    { _id: userId }
  );
  await placeOrder(codReq, codRes);

  assert.equal(codRes.statusCode, 201);
  assert.equal(codRes.payload.shippingCharge, 75);
  assert.equal(codRes.payload.codCharge, 0);
  // subtotal 100 + tax 5 + shipping 75 + cod 0 = 180
  assert.equal(codRes.payload.totalAmount, 180);

  // 3. Shipping OFF, COD OFF -> COD must be rejected, Razorpay must have 0 shipping & 0 COD
  await StoreSettings.findOneAndUpdate(
    { key: "default" },
    { shippingChargeEnabled: false, codEnabled: false }
  );

  const { req: blockedCodReq, res: blockedCodRes } = createReqRes(
    {
      shippingAddress: { address: "123 St", city: "Kochi", pincode: "682001", phone: "9876543210" },
      paymentMethod: "COD",
      orderItems: [{ product: productId, name: "Protein", qty: 1, price: 100 }],
    },
    { _id: userId }
  );
  await placeOrder(blockedCodReq, blockedCodRes);
  assert.equal(blockedCodRes.statusCode, 400);

  const { req: onlineReq, res: onlineRes } = createReqRes(
    {
      shippingAddress: { address: "123 St", city: "Kochi", pincode: "682001", phone: "9876543210" },
      paymentMethod: "Razorpay",
      orderItems: [{ product: productId, name: "Protein", qty: 1, price: 100 }],
    },
    { _id: userId }
  );
  await placeOrder(onlineReq, onlineRes);
  assert.equal(onlineRes.statusCode, 201);
  assert.equal(onlineRes.payload.shippingCharge, 0);
  assert.equal(onlineRes.payload.codCharge, 0);
  // subtotal 100 + tax 5 + shipping 0 + cod 0 = 105
  assert.equal(onlineRes.payload.totalAmount, 105);
});
