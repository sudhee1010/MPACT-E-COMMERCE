import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

import User from "../models/User.js";
import OtpChallenge from "../models/OtpChallenge.js";
import Address from "../models/Address.js";
import Cart from "../models/Cart.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";

import {
  requestWhatsappLoginOtp,
  verifyWhatsappLoginOtp,
  requestPhoneChangeOtp,
  verifyPhoneChangeOtp,
  __setWhatsappOtpSenderForTests,
} from "../controllers/whatsappAuthController.js";
import { logoutUser, updateCustomerProfile } from "../controllers/authController.js";
import { protect } from "../middlewares/authMiddleware.js";
import {
  saveAddress,
  getMyAddresses,
  updateAddressById,
  setDefaultAddress,
  deleteAddressById,
} from "../controllers/addressController.js";
import { mergeGuestCart } from "../controllers/cartController.js";

let mongoServer;
const savedEnv = {};

const createMockRes = () => {
  let statusCode = 200;
  return {
    statusCode,
    payload: null,
    cookies: {},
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
    cookie(name, value, opts) {
      this.cookies[name] = { value, opts };
    },
    clearCookie(name) {
      this.clearedCookies.push(name);
    },
  };
};

test.before(async () => {
  for (const key of [
    "JWT_SECRET",
    "OTP_RESEND_COOLDOWN_SECONDS",
    "OTP_MAX_REQUESTS_PER_PHONE",
    "OTP_MAX_ATTEMPTS",
  ]) {
    savedEnv[key] = process.env[key];
  }
  process.env.JWT_SECRET = "mpact_test_secret_whatsapp_auth";
  process.env.OTP_RESEND_COOLDOWN_SECONDS = "0";
  process.env.OTP_MAX_REQUESTS_PER_PHONE = "5";
  process.env.OTP_MAX_ATTEMPTS = "3";

  mongoose.set("strictQuery", false);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

test.after(async () => {
  __setWhatsappOtpSenderForTests(null);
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
  __setWhatsappOtpSenderForTests(null);
  process.env.OTP_RESEND_COOLDOWN_SECONDS = "0";
  process.env.OTP_MAX_REQUESTS_PER_PHONE = "5";
  process.env.OTP_MAX_ATTEMPTS = "3";
  await Promise.all([
    User.deleteMany({}),
    OtpChallenge.deleteMany({}),
    Address.deleteMany({}),
    Cart.deleteMany({}),
    Product.deleteMany({}),
    Category.deleteMany({}),
  ]);
});

/* ============================================================================
   1. WHATSAPP OTP AUTH, AUTO-REGISTRATION, SECURITY & SESSION REVOCATION
============================================================================ */

test("WhatsApp OTP: auto-creates customer account ONLY after OTP verification, authenticates existing customer without duplicate, prevents replay, and revokes token on logout", async () => {
  let lastOtp = null;
  __setWhatsappOtpSenderForTests(async ({ otp }) => {
    lastOtp = otp;
    return { error: false };
  });

  // 1. Request OTP for brand-new number — must NOT create account before verification or leak OTP
  const reqRes1 = createMockRes();
  await requestWhatsappLoginOtp(
    { body: { phone: "9876501234" }, headers: {}, ip: "10.0.0.1" },
    reqRes1
  );
  assert.equal(reqRes1.statusCode, 200);
  assert.equal(reqRes1.payload.otp, undefined);
  assert.equal(await User.countDocuments({}), 0); // No account created before OTP verify!

  // 2. Verify OTP -> automatically creates permanent customer account & sets HTTP-only cookie
  const verRes1 = createMockRes();
  await verifyWhatsappLoginOtp(
    { body: { phone: "9876501234", otp: lastOtp, name: "New Guest" } },
    verRes1
  );
  assert.equal(verRes1.statusCode, 200);
  assert.equal(verRes1.payload.isNewCustomer, true);
  assert.equal(verRes1.payload.user.phone, "919876501234");
  assert.equal(verRes1.payload.user.isPhoneVerified, true);
  assert.ok(verRes1.cookies.token?.opts?.httpOnly === true);

  const firstToken = verRes1.payload.token;
  const firstUserId = verRes1.payload.user._id.toString();

  // 3. Replay of same OTP MUST fail
  const replayRes = createMockRes();
  await verifyWhatsappLoginOtp(
    { body: { phone: "9876501234", otp: lastOtp } },
    replayRes
  );
  assert.equal(replayRes.statusCode, 400);

  // 4. Subsequent login with same number authenticates EXISTING customer (no duplicate user!)
  const reqRes2 = createMockRes();
  await requestWhatsappLoginOtp(
    { body: { phone: "9876501234" }, headers: {}, ip: "10.0.0.1" },
    reqRes2
  );
  assert.equal(reqRes2.statusCode, 200);

  const verRes2 = createMockRes();
  await verifyWhatsappLoginOtp(
    { body: { phone: "9876501234", otp: lastOtp } },
    verRes2
  );
  assert.equal(verRes2.statusCode, 200);
  assert.equal(verRes2.payload.isNewCustomer, false);
  assert.equal(verRes2.payload.user._id.toString(), firstUserId);
  assert.equal(await User.countDocuments({}), 1);

  // 5. Logout revokes session server-side so old JWT is rejected by protect middleware
  const logoutRes = createMockRes();
  await logoutUser({ headers: { authorization: `Bearer ${firstToken}` } }, logoutRes);
  assert.equal(logoutRes.statusCode, 200);
  assert.ok(logoutRes.clearedCookies.includes("token"));

  const authRes = createMockRes();
  let nextCalled = false;
  await protect(
    { headers: { authorization: `Bearer ${firstToken}` } },
    authRes,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(nextCalled, false);
  assert.equal(authRes.statusCode, 401);
});

test("WhatsApp OTP security: invalid OTP, max attempts, expiration, older OTP invalidation, cooldown, rate limit, and provider downtime", async () => {
  const otps = [];
  __setWhatsappOtpSenderForTests(async ({ otp }) => {
    otps.push(otp);
    return { error: false };
  });

  // Issue OTP #1 then OTP #2 -> OTP #1 must be invalidated
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    createMockRes()
  );
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    createMockRes()
  );

  const oldOtpRes = createMockRes();
  await verifyWhatsappLoginOtp({ body: { phone: "9988776655", otp: otps[0] } }, oldOtpRes);
  assert.equal(oldOtpRes.statusCode, 400);

  // Invalid OTP up to maxAttempts (3) locks out challenge
  for (let i = 0; i < 3; i++) {
    const badRes = createMockRes();
    await verifyWhatsappLoginOtp({ body: { phone: "9988776655", otp: "000000" } }, badRes);
    assert.equal(badRes.statusCode, 400);
  }
  const lockedRes = createMockRes();
  await verifyWhatsappLoginOtp({ body: { phone: "9988776655", otp: otps[1] } }, lockedRes);
  assert.equal(lockedRes.statusCode, 400);

  // Expired OTP rejected
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    createMockRes()
  );
  await OtpChallenge.updateMany({ phone: "919988776655" }, { expiresAt: new Date(Date.now() - 1000) });
  const expRes = createMockRes();
  await verifyWhatsappLoginOtp({ body: { phone: "9988776655", otp: otps[2] } }, expRes);
  assert.equal(expRes.statusCode, 400);
  assert.equal(expRes.payload.code, "OTP_EXPIRED");

  // Rate limit blocks after maxRequestsPerPhone (5)
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    createMockRes()
  );
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    createMockRes()
  );
  const rateLimitedRes = createMockRes();
  await requestWhatsappLoginOtp(
    { body: { phone: "9988776655" }, headers: {}, ip: "10.0.0.2" },
    rateLimitedRes
  );
  assert.equal(rateLimitedRes.statusCode, 429);

  // Resend cooldown enforced
  process.env.OTP_RESEND_COOLDOWN_SECONDS = "60";
  await requestWhatsappLoginOtp(
    { body: { phone: "9111222333" }, headers: {}, ip: "10.0.0.3" },
    createMockRes()
  );
  const cooldownRes = createMockRes();
  await requestWhatsappLoginOtp(
    { body: { phone: "9111222333" }, headers: {}, ip: "10.0.0.3" },
    cooldownRes
  );
  assert.equal(cooldownRes.statusCode, 429);
  process.env.OTP_RESEND_COOLDOWN_SECONDS = "0";

  // Provider downtime returns 503 and does NOT bypass auth
  __setWhatsappOtpSenderForTests(async () => {
    throw new Error("Happilee unavailable");
  });
  const downRes = createMockRes();
  await requestWhatsappLoginOtp(
    { body: { phone: "9222333444" }, headers: {}, ip: "10.0.0.4" },
    downRes
  );
  assert.equal(downRes.statusCode, 503);
});

test("Verified mobile number change requires OTP and blocks direct profile edit or duplicate phone", async () => {
  const userA = await User.create({
    name: "User A",
    phone: "919000000001",
    isPhoneVerified: true,
    isEmailVerified: true,
  });
  await User.create({
    name: "User B",
    phone: "919000000002",
    isPhoneVerified: true,
    isEmailVerified: true,
  });

  // Direct profile edit of phone is rejected
  const directEditRes = createMockRes();
  await updateCustomerProfile(
    { user: userA, body: { name: "User A", phone: "9000000099" } },
    directEditRes
  );
  assert.equal(directEditRes.statusCode, 400);
  assert.equal(directEditRes.payload.code, "PHONE_OTP_REQUIRED");

  // Request OTP for User B's already-taken number is rejected (409)
  const dupRes = createMockRes();
  await requestPhoneChangeOtp(
    { user: userA, body: { newPhone: "9000000002" }, headers: {}, ip: "10.0.0.5" },
    dupRes
  );
  assert.equal(dupRes.statusCode, 409);

  // Request & verify OTP for a brand-new number succeeds
  let capturedOtp = null;
  __setWhatsappOtpSenderForTests(async ({ otp }) => {
    capturedOtp = otp;
    return { error: false };
  });

  const reqChangeRes = createMockRes();
  await requestPhoneChangeOtp(
    { user: userA, body: { newPhone: "9000000099" }, headers: {}, ip: "10.0.0.5" },
    reqChangeRes
  );
  assert.equal(reqChangeRes.statusCode, 200);

  const verChangeRes = createMockRes();
  await verifyPhoneChangeOtp(
    { user: userA, body: { newPhone: "9000000099", otp: capturedOtp } },
    verChangeRes
  );
  assert.equal(verChangeRes.statusCode, 200);
  assert.equal(verChangeRes.payload.user.phone, "919000000099");
});

/* ============================================================================
   2. SAFE GUEST CART MERGE
============================================================================ */

test("Guest cart merge uses live DB prices, prevents duplicate doubling, caps stock, and skips unavailable products", async () => {
  const user = await User.create({
    name: "Cart User",
    phone: "919555555555",
    isPhoneVerified: true,
    isEmailVerified: true,
  });
  const cat = await Category.create({ name: "Gear", slug: "gear" });
  const prod1 = await Product.create({
    name: "Creatine",
    category: cat._id,
    originalPrice: 1200,
    price: 900,
    countInStock: 5,
    isActive: true,
  });
  const prod2 = await Product.create({
    name: "Out Of Stock Bar",
    category: cat._id,
    originalPrice: 500,
    price: 400,
    countInStock: 0,
    isActive: true,
  });

  // Pre-existing cart item qty 2
  await Cart.create({
    user: user._id,
    items: [{ product: prod1._id, quantity: 2, price: 800, originalPrice: 1200 }],
    totalPrice: 1600,
  });

  // Merge guest cart (tampered price ₹1, qty 3 for prod1, plus out-of-stock prod2)
  const mergeRes = createMockRes();
  await mergeGuestCart(
    {
      user,
      body: {
        items: [
          { productId: prod1._id.toString(), quantity: 3, price: 1 },
          { productId: prod2._id.toString(), quantity: 1 },
        ],
      },
    },
    mergeRes
  );

  assert.equal(mergeRes.statusCode, 200);
  assert.equal(mergeRes.payload.items.length, 1);
  assert.equal(mergeRes.payload.items[0].quantity, 3); // max(2, 3), NOT unintended 5
  assert.equal(mergeRes.payload.items[0].price, 900); // authoritative DB price
  assert.equal(mergeRes.payload.totalPrice, 2700);
  assert.equal(mergeRes.payload.skippedItems.length, 1);

  // Calling merge again is completely idempotent (still qty 3)
  const mergeRes2 = createMockRes();
  await mergeGuestCart(
    { user, body: { items: [{ productId: prod1._id.toString(), quantity: 3 }] } },
    mergeRes2
  );
  assert.equal(mergeRes2.payload.items[0].quantity, 3);
});

/* ============================================================================
   3. MULTIPLE SAVED ADDRESSES & OWNERSHIP SECURITY
============================================================================ */

test("Multiple addresses CRUD, default promotion, and ownership isolation", async () => {
  const userA = await User.create({
    name: "Addr User A",
    phone: "919666666661",
    isPhoneVerified: true,
    isEmailVerified: true,
  });
  const userB = await User.create({
    name: "Addr User B",
    phone: "919666666662",
    isPhoneVerified: true,
    isEmailVerified: true,
  });

  // Add first address -> automatically default
  const r1 = createMockRes();
  await saveAddress(
    {
      user: userA,
      body: {
        addressType: "Home",
        fullName: "Addr User A",
        phoneNumber: "9666666661",
        addressLine1: "Line 1 Home",
        landmark: "Near Park",
        city: "Kochi",
        state: "Kerala",
        pincode: "682001",
      },
    },
    r1,
    (err) => {
      throw err;
    }
  );
  assert.equal(r1.statusCode, 201);
  assert.equal(r1.payload.address.isDefault, true);
  const addr1Id = r1.payload.address._id.toString();

  // Add second address (Work)
  const r2 = createMockRes();
  await saveAddress(
    {
      user: userA,
      body: {
        addressType: "Work",
        fullName: "Addr User A",
        phoneNumber: "9666666661",
        addressLine1: "Line 1 Office",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560001",
        isDefault: false,
      },
    },
    r2,
    (err) => {
      throw err;
    }
  );
  assert.equal(r2.statusCode, 201);
  const addr2Id = r2.payload.address._id.toString();

  const listRes = createMockRes();
  await getMyAddresses({ user: userA }, listRes, (err) => {
    throw err;
  });
  assert.equal(listRes.payload.addresses.length, 2);

  // User B CANNOT edit, set default, or delete User A's address (403)
  const badEdit = createMockRes();
  await updateAddressById(
    { user: userB, params: { id: addr1Id }, body: { city: "Hacked" } },
    badEdit,
    (err) => {
      throw err;
    }
  );
  assert.equal(badEdit.statusCode, 403);

  const badDel = createMockRes();
  await deleteAddressById(
    { user: userB, params: { id: addr1Id } },
    badDel,
    (err) => {
      throw err;
    }
  );
  assert.equal(badDel.statusCode, 403);

  // Set addr2 as default
  const defRes = createMockRes();
  await setDefaultAddress({ user: userA, params: { id: addr2Id } }, defRes, (err) => {
    throw err;
  });
  assert.equal(defRes.statusCode, 200);
  assert.equal(defRes.payload.address.isDefault, true);

  // Delete default addr2 -> addr1 promoted back to default
  const delRes = createMockRes();
  await deleteAddressById({ user: userA, params: { id: addr2Id } }, delRes, (err) => {
    throw err;
  });
  assert.equal(delRes.statusCode, 200);
  assert.equal(delRes.payload.addresses.length, 1);
  assert.equal(delRes.payload.addresses[0].isDefault, true);
});
