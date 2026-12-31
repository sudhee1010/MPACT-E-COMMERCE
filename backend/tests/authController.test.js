import test from 'node:test';
import assert from 'node:assert/strict';
import { loginUser, verifyOTP } from '../controllers/authController.js';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoServer;
const testDbUri = process.env.TEST_MONGO_URI || '';

const createReqRes = (body = {}) => {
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
  return { req: { body }, res };
};

test.before(async () => {
  mongoose.set('strictQuery', false);

  if (testDbUri) {
    await mongoose.connect(testDbUri);
  } else {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }

  await User.deleteMany({});
});

test.after(async () => {
  await User.deleteMany({});
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test('register and verify OTP then login with WhatsApp number', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const hashedOTP = await bcrypt.hash('000000', 10);
  const hashedPassword = await bcrypt.hash('password123', 10);

  await User.create({
    name: 'Test User',
    email: 'verify@test.com',
    password: hashedPassword,
    phone: '919876543210',
    isEmailVerified: false,
    otp: hashedOTP,
    otpExpiry: Date.now() + 600000,
  });

  const verifyReq = { body: { email: 'verify@test.com', otp: '000000' } };
  const { res: verifyRes } = createReqRes();
  await verifyOTP(verifyReq, verifyRes);

  assert.equal(verifyRes.statusCode, 200);
  assert.equal(verifyRes.payload.message, 'verification successfull');
  assert.ok(verifyRes.payload.token);
  assert.ok(verifyRes.payload.user.isEmailVerified);

  const { req: loginReq, res: loginRes } = createReqRes({
    phone: '9876543210',
    password: 'password123',
  });
  await loginUser(loginReq, loginRes);

  assert.equal(loginRes.statusCode, 200);
  assert.equal(loginRes.payload.message, 'Login successful');
  assert.ok(loginRes.payload.token);
  assert.equal(loginRes.payload.user.phone, '919876543210');

  const { req: legacyLoginReq, res: legacyLoginRes } = createReqRes({
    phone: '+91 9876543210',
    password: 'password123',
  });
  await loginUser(legacyLoginReq, legacyLoginRes);
  assert.equal(legacyLoginRes.statusCode, 200);

  const { req: wrongPassReq, res: wrongPassRes } = createReqRes({
    phone: '9876543210',
    password: 'wrongpassword',
  });
  await loginUser(wrongPassReq, wrongPassRes);
  assert.equal(wrongPassRes.statusCode, 401);
});

test('login works for legacy 10-digit stored phone numbers', async () => {
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
  const hashedPassword = await bcrypt.hash('adminpass123', 10);

  await User.create({
    name: 'Legacy Admin',
    email: 'admin@test.com',
    password: hashedPassword,
    phone: '8888777766',
    isEmailVerified: true,
    role: 'admin',
  });

  const { req, res } = createReqRes({
    phone: '8888777766',
    password: 'adminpass123',
  });
  await loginUser(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.user.role, 'admin');
  assert.equal(res.payload.user.phone, '8888777766');
});
