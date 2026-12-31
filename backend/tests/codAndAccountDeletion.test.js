import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import User from "../models/User.js";
import Order from "../models/Order.js";
import CodCheckoutIntent from "../models/CodCheckoutIntent.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Cart from "../models/Cart.js";
import Address from "../models/Address.js";
import StoreSettings from "../models/StoreSettings.js";
import PaymentRecord from "../models/PaymentRecord.js";

import { updateStoreSettings } from "../controllers/storeSettingsController.js";
import { placeOrder } from "../controllers/orderController.js";
import {
  createCodFeePaymentOrder,
  verifyCodFeePayment,
  markCodFeePaymentFailed,
  handleRazorpayWebhook,
  __setRazorpayClientForTests,
} from "../controllers/paymentController.js";
import { getAllOrders, markCODAsPaid } from "../controllers/adminOrderController.js";
import {
  getDeleteAccountEligibility,
  requestDeleteAccountOtp,
  confirmDeleteAccount,
  __setSendWhatsappOtpForTests,
} from "../controllers/accountDeletionController.js";
import { deleteMe } from "../controllers/authController.js";
import { protect } from "../middlewares/authMiddleware.js";
import jwt from "jsonwebtoken";

let mongoServer;
const savedEnv = {};

const createMockRes = () => {
  let statusCode = 200;
  return {
    statusCode,
    payload: null,
    clearedCookies: [],
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      this.statusCode = statusCode;
      this.payload = data;
      return this;
    },
    clearCookie(name) {
      this.clearedCookies.push(name);
    },
  };
};

const signRzp = (orderId, paymentId, secret) =>
  crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");

test.before(async () => {
  for (const key of [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "JWT_SECRET",
    "SHIPROCKET_EMAIL",
    "SHIPROCKET_PASSWORD",
  ]) {
    savedEnv[key] = process.env[key];
  }

  process.env.RAZORPAY_KEY_ID = "rzp_test_key";
  process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_12345";
  process.env.RAZORPAY_WEBHOOK_SECRET = "rzp_wh_secret_98765";
  process.env.JWT_SECRET = "jwt_test_secret_mpact";
  delete process.env.SHIPROCKET_EMAIL;
  delete process.env.SHIPROCKET_PASSWORD;

  mongoose.set("strictQuery", false);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

test.after(async () => {
  __setRazorpayClientForTests(null);
  __setSendWhatsappOtpForTests(null);
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  __setRazorpayClientForTests(null);
  __setSendWhatsappOtpForTests(null);
  await Promise.all([
    User.deleteMany({}),
    Order.deleteMany({}),
    CodCheckoutIntent.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
    Cart.deleteMany({}),
    Address.deleteMany({}),
    StoreSettings.deleteMany({}),
    PaymentRecord.deleteMany({}),
  ]);
});

const createTestFixtures = async () => {
  const user = await User.create({
    name: "Test Customer",
    email: "customer@example.com",
    phone: "919876543210",
    password: "hashedpassword",
    isEmailVerified: true,
    role: "customer",
  });
  const category = await Category.create({ name: "Supplements", slug: "supplements" });
  const product = await Product.create({
    name: "MPACT Whey 1kg",
    category: category._id,
    originalPrice: 1200,
    price: 1000,
    countInStock: 20,
    isActive: true,
  });
  return { user, product };
};

/* ============================================================================
   COD ACCEPTANCE TESTS
============================================================================ */

test("COD Admin Config: fixed fee, percentage fee, switching modes, and max % validation", async () => {
  // 1. Fixed mode
  const fixedRes = createMockRes();
  await updateStoreSettings(
    {
      body: {
        shippingChargeEnabled: true,
        shippingCharge: 40,
        codEnabled: true,
        codFeeType: "fixed",
        codFixedFee: 100,
        codPercentageFee: 10,
      },
    },
    fixedRes
  );
  assert.equal(fixedRes.statusCode, 200);
  assert.equal(fixedRes.payload.settings.codFeeType, "fixed");
  assert.equal(fixedRes.payload.settings.codCharge, 100);

  // 2. Switch to percentage mode
  const pctRes = createMockRes();
  await updateStoreSettings(
    {
      body: {
        codFeeType: "percentage",
        codPercentageFee: 12.5,
      },
    },
    pctRes
  );
  assert.equal(pctRes.statusCode, 200);
  assert.equal(pctRes.payload.settings.codFeeType, "percentage");
  assert.equal(pctRes.payload.settings.codPercentageFee, 12.5);

  // 3. Reject > max percentage (50%) and negative values
  const invalidPctRes = createMockRes();
  await updateStoreSettings({ body: { codPercentageFee: 55 } }, invalidPctRes);
  assert.equal(invalidPctRes.statusCode, 400);

  const negFixedRes = createMockRes();
  await updateStoreSettings({ body: { codFixedFee: -20 } }, negFixedRes);
  assert.equal(negFixedRes.statusCode, 400);

  const invalidTypeRes = createMockRes();
  await updateStoreSettings({ body: { codFeeType: "tiered" } }, invalidTypeRes);
  assert.equal(invalidTypeRes.statusCode, 400);
});

test("COD Fixed Fee E2E: Razorpay charges COD fee only, failed payment does not confirm, verified payment confirms & sets delivery balance, admin collects once, admin fee changes do not alter existing order", async () => {
  const { user, product } = await createTestFixtures();

  await StoreSettings.create({
    key: "default",
    shippingChargeEnabled: true,
    shippingCharge: 40,
    codEnabled: true,
    codFeeType: "fixed",
    codCharge: 100,
    codPercentageFee: 15, // must NOT be used because mode is "fixed"
    useDynamicShiprocketRates: false,
  });

  const razorpayCalls = [];
  __setRazorpayClientForTests({
    orders: {
      async create(opts) {
        razorpayCalls.push(opts);
        return {
          id: `order_rzp_cod_${razorpayCalls.length}`,
          amount: opts.amount,
          currency: opts.currency,
        };
      },
    },
  });

  const shippingAddress = {
    name: "Test Customer",
    email: "customer@example.com",
    address: "MG Road",
    city: "Kochi",
    state: "Kerala",
    pincode: "682001",
    phone: "9876543210",
  };

  // Bypass attempt via placeOrder directly must be rejected!
  const bypassRes = createMockRes();
  await placeOrder(
    {
      user,
      body: {
        shippingAddress,
        paymentMethod: "COD",
        orderItems: [{ product: product._id, name: product.name, qty: 1, price: 1000 }],
      },
    },
    bypassRes
  );
  assert.equal(bypassRes.statusCode, 400);
  assert.equal(bypassRes.payload.code, "COD_FEE_PAYMENT_REQUIRED");

  // 1. Create COD fee Razorpay order (Subtotal ₹1000, Tax ₹50, Shipping ₹40, COD fee ₹100 => Total ₹1190, Delivery balance ₹1090)
  const createRes = createMockRes();
  await createCodFeePaymentOrder(
    {
      user,
      body: {
        shippingAddress,
        orderItems: [{ product: product._id, name: product.name, qty: 1, price: 1000 }],
        codCharge: 1, // tampered frontend value must be ignored
      },
    },
    createRes
  );

  assert.equal(createRes.statusCode, 200);
  assert.equal(createRes.payload.requiresUpfrontPayment, true);
  assert.equal(createRes.payload.codFee, 100);
  assert.equal(createRes.payload.totalAmount, 1190);
  assert.equal(createRes.payload.deliveryBalance, 1090);
  // Razorpay MUST be created for COD FEE ONLY (₹100 = 10000 paise), NOT full order ₹1190!
  assert.equal(razorpayCalls.length, 1);
  assert.equal(razorpayCalls[0].amount, 10000);

  const checkoutIntentId = createRes.payload.checkoutIntentId;
  const rzpOrderId = createRes.payload.razorpayOrderId;

  // CRITICAL: Before payment is verified, ZERO Order document exists and Admin Orders MUST be empty!
  assert.equal(await Order.countDocuments({}), 0);
  const adminOrdersBeforeRes = createMockRes();
  await getAllOrders({}, adminOrdersBeforeRes);
  assert.equal(adminOrdersBeforeRes.payload.length, 0);

  // 2. Failed/dismissed payment must NOT create any Order or reach Admin side
  const failRes = createMockRes();
  await markCodFeePaymentFailed(
    { user, body: { checkoutIntentId, reason: "Card declined" } },
    failRes
  );
  assert.equal(failRes.statusCode, 200);
  assert.equal(await Order.countDocuments({}), 0);
  const failedIntent = await CodCheckoutIntent.findById(checkoutIntentId);
  assert.equal(failedIntent.status, "failed");

  // 3. Invalid signature must NOT create any Order or reach Admin side
  const badSigRes = createMockRes();
  await verifyCodFeePayment(
    {
      user,
      body: {
        checkoutIntentId,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: "pay_cod_001",
        razorpay_signature: "invalid_signature",
      },
    },
    badSigRes
  );
  assert.equal(badSigRes.statusCode, 400);
  assert.equal(await Order.countDocuments({}), 0);

  // 4. Valid Razorpay verification creates & confirms COD order, keeps paymentStatus = "partially_paid" (NOT "paid")
  const validSig = signRzp(rzpOrderId, "pay_cod_001", process.env.RAZORPAY_KEY_SECRET);
  const verifyRes = createMockRes();
  await verifyCodFeePayment(
    {
      user,
      body: {
        checkoutIntentId,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: "pay_cod_001",
        razorpay_signature: validSig,
      },
    },
    verifyRes
  );
  assert.equal(verifyRes.statusCode, 200);
  assert.equal(verifyRes.payload.order.orderStatus, "placed");
  assert.equal(verifyRes.payload.order.paymentStatus, "partially_paid");
  assert.equal(verifyRes.payload.order.codFeePayment.status, "paid");
  assert.equal(verifyRes.payload.order.codFeePayment.paidAmount, 100);
  assert.equal(verifyRes.payload.order.deliveryPayment.balanceAmount, 1090);
  assert.equal(verifyRes.payload.order.deliveryPayment.status, "pending");

  const orderId = verifyRes.payload.order._id.toString();
  assert.equal(await Order.countDocuments({}), 1);
  const adminOrdersAfterRes = createMockRes();
  await getAllOrders({}, adminOrdersAfterRes);
  assert.equal(adminOrdersAfterRes.payload.length, 1);

  // 5. Repeated callback AND Razorpay webhook MUST be idempotent (no duplicate Order or PaymentRecord)
  const repeatVerifyRes = createMockRes();
  await verifyCodFeePayment(
    {
      user,
      body: {
        checkoutIntentId,
        razorpay_order_id: rzpOrderId,
        razorpay_payment_id: "pay_cod_001",
        razorpay_signature: validSig,
      },
    },
    repeatVerifyRes
  );
  assert.equal(repeatVerifyRes.statusCode, 200);
  assert.equal(repeatVerifyRes.payload.alreadyProcessed, true);
  assert.equal(await Order.countDocuments({}), 1);

  const webhookBody = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: "pay_cod_001",
          order_id: rzpOrderId,
          amount: 10000,
        },
      },
    },
  };
  const rawBody = JSON.stringify(webhookBody);
  const whSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  const whRes = createMockRes();
  await handleRazorpayWebhook(
    {
      headers: {
        "x-razorpay-signature": whSig,
        "x-razorpay-event-id": "evt_cod_001",
      },
      body: webhookBody,
      rawBody,
    },
    whRes
  );
  assert.equal(whRes.statusCode, 200);
  assert.equal(whRes.payload.alreadyProcessed, true);

  const codFeeRecords = await PaymentRecord.find({ order: orderId, type: "cod_fee" });
  assert.equal(codFeeRecords.length, 1);
  assert.equal(codFeeRecords[0].amount, 100);

  // 6. Admin changes COD settings AFTER order creation — existing order must NOT be altered!
  const changeRes = createMockRes();
  await updateStoreSettings(
    { body: { codFeeType: "percentage", codPercentageFee: 25, codFixedFee: 500 } },
    changeRes
  );
  assert.equal(changeRes.statusCode, 200);

  let dbOrder = await Order.findById(orderId);
  assert.equal(dbOrder.codFeeType, "fixed");
  assert.equal(dbOrder.codCharge, 100);
  assert.equal(dbOrder.codFeeConfigSnapshot.fixedAmount, 100);
  assert.equal(dbOrder.totalAmount, 1190);

  // 7. Admin records delivery balance collection -> marks order fully paid; second attempt blocked!
  const collectRes = createMockRes();
  await markCODAsPaid({ params: { id: orderId }, body: { reference: "CASH-DEL-1" } }, collectRes);
  assert.equal(collectRes.statusCode, 200);
  assert.equal(collectRes.payload.order.paymentStatus, "paid");
  assert.equal(collectRes.payload.order.deliveryPayment.status, "collected");
  assert.equal(collectRes.payload.order.deliveryPayment.collectedAmount, 1090);

  const allPaymentRecords = await PaymentRecord.find({ order: orderId });
  assert.equal(allPaymentRecords.length, 2); // 1 cod_fee + 1 delivery_collection

  const doubleCollectRes = createMockRes();
  await markCODAsPaid({ params: { id: orderId }, body: {} }, doubleCollectRes);
  assert.equal(doubleCollectRes.statusCode, 400);
});

test("COD Percentage Mode: calculates fee on discounted product subtotal (excluding shipping & tax) and reconciles via Razorpay webhook", async () => {
  const { user, product } = await createTestFixtures();

  await StoreSettings.create({
    key: "default",
    shippingChargeEnabled: true,
    shippingCharge: 40,
    codEnabled: true,
    codFeeType: "percentage",
    codCharge: 500, // must NOT be used because mode is "percentage"
    codPercentageFee: 10,
    useDynamicShiprocketRates: false,
  });

  const razorpayCalls = [];
  __setRazorpayClientForTests({
    orders: {
      async create(opts) {
        razorpayCalls.push(opts);
        return { id: "order_rzp_pct_1", amount: opts.amount, currency: "INR" };
      },
    },
  });

  const createRes = createMockRes();
  await createCodFeePaymentOrder(
    {
      user,
      body: {
        shippingAddress: {
          name: "Test Customer",
          email: "customer@example.com",
          address: "123 St",
          city: "Kochi",
          state: "Kerala",
          pincode: "682001",
          phone: "9876543210",
        },
        orderItems: [{ product: product._id, name: product.name, qty: 2, price: 1000 }], // subtotal ₹2000
      },
    },
    createRes
  );

  // Subtotal ₹2000 => 10% COD fee = ₹200 (NOT on shipping ₹40 or tax ₹100)
  // Order Total = 2000 + 100 (5% tax) + 40 (shipping) + 200 (COD fee) = ₹2340
  // Delivery balance = 2340 - 200 = ₹2140
  assert.equal(createRes.statusCode, 200);
  assert.equal(createRes.payload.codFee, 200);
  assert.equal(createRes.payload.codFeeType, "percentage");
  assert.equal(createRes.payload.totalAmount, 2340);
  assert.equal(createRes.payload.deliveryBalance, 2140);
  assert.equal(razorpayCalls[0].amount, 20000);

  // Webhook confirms the COD order even if browser closed before /verify-cod-fee
  const webhookBody = {
    event: "payment.captured",
    payload: {
      payment: {
        entity: { id: "pay_pct_001", order_id: "order_rzp_pct_1", amount: 20000 },
      },
    },
  };
  const rawBody = JSON.stringify(webhookBody);
  const whSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  const whRes = createMockRes();
  await handleRazorpayWebhook(
    {
      headers: { "x-razorpay-signature": whSig, "x-razorpay-event-id": "evt_pct_001" },
      body: webhookBody,
      rawBody,
    },
    whRes
  );
  assert.equal(whRes.statusCode, 200);
  assert.equal(whRes.payload.orderStatus, "placed");
  assert.equal(whRes.payload.paymentStatus, "partially_paid");
});

/* ============================================================================
   ACCOUNT DELETION ACCEPTANCE TESTS
============================================================================ */

test("Account Deletion: active order blocks deletion; delivered & cancelled orders do NOT block deletion", async () => {
  const { user, product } = await createTestFixtures();

  // Delivered and cancelled orders should NOT block deletion
  await Order.create([
    {
      user: user._id,
      orderItems: [{ product: product._id, name: product.name, quantity: 1, price: 1000 }],
      shippingAddress: { address: "A", city: "Kochi", pincode: "682001", phone: "9876543210" },
      orderStatus: "delivered",
      paymentStatus: "paid",
      taxAmount: 50,
      totalAmount: 1090,
    },
    {
      user: user._id,
      orderItems: [{ product: product._id, name: product.name, quantity: 1, price: 1000 }],
      shippingAddress: { address: "A", city: "Kochi", pincode: "682001", phone: "9876543210" },
      orderStatus: "cancelled",
      paymentStatus: "cancelled",
      taxAmount: 50,
      totalAmount: 1090,
    },
  ]);

  const eligRes1 = createMockRes();
  await getDeleteAccountEligibility({ user }, eligRes1);
  assert.equal(eligRes1.statusCode, 200);
  assert.equal(eligRes1.payload.eligible, true);

  // Add an active ("shipped") order -> must strictly block eligibility & OTP request
  await Order.create({
    user: user._id,
    orderItems: [{ product: product._id, name: product.name, quantity: 1, price: 1000 }],
    shippingAddress: { address: "A", city: "Kochi", pincode: "682001", phone: "9876543210" },
    orderStatus: "shipped",
    paymentStatus: "paid",
    taxAmount: 50,
    totalAmount: 1090,
  });

  const eligRes2 = createMockRes();
  await getDeleteAccountEligibility({ user }, eligRes2);
  assert.equal(eligRes2.payload.eligible, false);
  assert.equal(eligRes2.payload.activeOrderCount, 1);

  let otpSent = false;
  __setSendWhatsappOtpForTests(async () => {
    otpSent = true;
  });

  const reqOtpRes = createMockRes();
  await requestDeleteAccountOtp({ user }, reqOtpRes);
  assert.equal(reqOtpRes.statusCode, 409);
  assert.equal(reqOtpRes.payload.code, "ACTIVE_ORDERS_EXIST");
  assert.equal(otpSent, false);

  // Legacy DELETE /api/auth/delete-me bypass must be blocked
  const legacyRes = createMockRes();
  await deleteMe({ user }, legacyRes);
  assert.equal(legacyRes.statusCode, 400);
});

test("Account Deletion: invalid OTP, expired OTP, newly created active order before final confirm, and successful anonymization preserving financial records", async () => {
  const { user, product } = await createTestFixtures();

  const historicalOrder = await Order.create({
    user: user._id,
    orderItems: [{ product: product._id, name: product.name, quantity: 1, price: 1000 }],
    shippingAddress: { address: "A", city: "Kochi", pincode: "682001", phone: "9876543210" },
    orderStatus: "delivered",
    paymentStatus: "paid",
    taxAmount: 50,
    totalAmount: 1090,
  });
  await PaymentRecord.create({
    order: historicalOrder._id,
    user: user._id,
    type: "prepaid_order",
    method: "Razorpay",
    amount: 1090,
    status: "paid",
    razorpayPaymentId: "pay_hist_001",
  });
  await Cart.create({ user: user._id, items: [] });
  await Address.create({
    userId: user._id,
    fullName: "Test Customer",
    phoneNumber: "9876543210",
    email: "customer@example.com",
    addressLine1: "MG Road",
    city: "Kochi",
    state: "Kerala",
    pincode: "682001",
  });

  let capturedOtp = null;
  __setSendWhatsappOtpForTests(async ({ otp }) => {
    capturedOtp = otp;
    return { error: false };
  });

  // 1. Request OTP
  const reqOtpRes = createMockRes();
  await requestDeleteAccountOtp({ user }, reqOtpRes);
  assert.equal(reqOtpRes.statusCode, 200);
  assert.ok(capturedOtp && capturedOtp.length === 6);

  // 2. Invalid OTP blocks deletion
  const badOtpRes = createMockRes();
  await confirmDeleteAccount({ user, body: { otp: "000000" } }, badOtpRes);
  assert.equal(badOtpRes.statusCode, 400);
  assert.equal(badOtpRes.payload.code, "INVALID_OTP");

  // 3. Expired OTP blocks deletion
  await User.findByIdAndUpdate(user._id, { deleteOtpExpiry: new Date(Date.now() - 1000) });
  const expOtpRes = createMockRes();
  await confirmDeleteAccount({ user, body: { otp: capturedOtp } }, expOtpRes);
  assert.equal(expOtpRes.statusCode, 400);
  assert.equal(expOtpRes.payload.code, "OTP_EXPIRED");

  // 4. Request fresh OTP, then place a NEW active order BEFORE final confirm -> must block!
  const reqOtpRes2 = createMockRes();
  await requestDeleteAccountOtp({ user }, reqOtpRes2);
  assert.equal(reqOtpRes2.statusCode, 200);

  const newlyPlacedActiveOrder = await Order.create({
    user: user._id,
    orderItems: [{ product: product._id, name: product.name, quantity: 1, price: 1000 }],
    shippingAddress: { address: "A", city: "Kochi", pincode: "682001", phone: "9876543210" },
    orderStatus: "placed",
    paymentStatus: "partially_paid",
    taxAmount: 50,
    totalAmount: 1190,
  });

  const raceBlockRes = createMockRes();
  await confirmDeleteAccount({ user, body: { otp: capturedOtp } }, raceBlockRes);
  assert.equal(raceBlockRes.statusCode, 409);
  assert.equal(raceBlockRes.payload.code, "ACTIVE_ORDERS_EXIST");

  // 5. Cancel that active order, request fresh OTP, confirm deletion -> succeeds & preserves orders/payments!
  newlyPlacedActiveOrder.orderStatus = "cancelled";
  await newlyPlacedActiveOrder.save();

  const reqOtpRes3 = createMockRes();
  await requestDeleteAccountOtp({ user }, reqOtpRes3);
  assert.equal(reqOtpRes3.statusCode, 200);

  const confirmRes = createMockRes();
  await confirmDeleteAccount({ user, body: { otp: capturedOtp } }, confirmRes);
  assert.equal(confirmRes.statusCode, 200);
  assert.equal(confirmRes.payload.deleted, true);

  // User PII anonymized & marked deleted
  const deletedUser = await User.findById(user._id);
  assert.equal(deletedUser.isDeleted, true);
  assert.equal(deletedUser.name, "Deleted User");
  assert.ok(deletedUser.email.startsWith("deleted_"));
  assert.ok(deletedUser.phone.startsWith("deleted_"));

  // Cart & Address removed
  assert.equal(await Cart.countDocuments({ user: user._id }), 0);
  assert.equal(await Address.countDocuments({ userId: user._id }), 0);

  // Historical orders & PaymentRecords MUST remain preserved!
  assert.equal(await Order.countDocuments({ user: user._id }), 2);
  assert.equal(await PaymentRecord.countDocuments({ order: historicalOrder._id }), 1);

  // Old JWT token MUST be rejected by protect middleware
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  const authRes = createMockRes();
  let nextCalled = false;
  await protect(
    { headers: { authorization: `Bearer ${token}` } },
    authRes,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, false);
  assert.equal(authRes.statusCode, 401);
});
