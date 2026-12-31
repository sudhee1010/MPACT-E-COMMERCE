import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import OtpChallenge from "../models/OtpChallenge.js";
import { generateSecureOTP } from "../utils/otpHelper.js";
import { formatPhoneNumber } from "../utils/formatPhoneNumber.js";
import { sendWhatsappOTP as defaultSendWhatsappOTP } from "../utils/sendWhatsappOTP.js";

const parseEnvNumber = (raw, fallback, min = 0) => {
  if (raw === undefined || raw === null || String(raw).trim() === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.max(parsed, min) : fallback;
};

const getOtpConfig = () => ({
  expirySeconds: parseEnvNumber(process.env.OTP_EXPIRY_SECONDS, 300, 30),
  resendCooldownSeconds: parseEnvNumber(process.env.OTP_RESEND_COOLDOWN_SECONDS, 30, 0),
  maxAttempts: parseEnvNumber(process.env.OTP_MAX_ATTEMPTS, 5, 1),
  rateLimitWindowMs: parseEnvNumber(process.env.OTP_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000, 60000),
  maxRequestsPerPhone: parseEnvNumber(process.env.OTP_MAX_REQUESTS_PER_PHONE, 5, 1),
  maxRequestsPerIp: parseEnvNumber(process.env.OTP_MAX_REQUESTS_PER_IP, 15, 1),
});

let sendWhatsappOtpOverride = null;
export const __setWhatsappOtpSenderForTests = (fn) => {
  sendWhatsappOtpOverride = fn;
};
const getOtpSender = () => sendWhatsappOtpOverride || defaultSendWhatsappOTP;

export const normalizeIndianPhone = (rawPhone) => {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  const formatted = formatPhoneNumber(rawPhone);
  return formatted && /^\d{10,15}$/.test(formatted) ? formatted : "";
};

export const getPhoneLookupCandidates = (normalizedPhone) => {
  const digits = String(normalizedPhone || "").replace(/\D/g, "");
  const set = new Set([digits, `+${digits}`]);
  if (digits.length === 12 && digits.startsWith("91")) {
    const local10 = digits.slice(2);
    set.add(local10);
    set.add(`0${local10}`);
    set.add(`91${local10}`);
    set.add(`+91${local10}`);
  }
  return Array.from(set).filter(Boolean);
};

const getClientIp = (req) => {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
};

const signSessionToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      tv: user.tokenVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

export const setSessionCookie = (res, token) => {
  if (typeof res.cookie !== "function") return;
  const isProd = process.env.NODE_ENV === "production";
  res.cookie("token", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
};

export const clearSessionCookie = (res) => {
  if (typeof res.clearCookie !== "function") return;
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie("token", {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
};

const serializeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email || "",
  phone: user.phone,
  address: user.address || "",
  profileImage: user.profileImage || { url: "", public_id: "" },
  role: user.role || "customer",
  authMethod: user.authMethod || "whatsapp_otp",
  isPhoneVerified: Boolean(user.isPhoneVerified),
  isEmailVerified: Boolean(user.isEmailVerified),
  isBanned: Boolean(user.isBanned),
  createdAt: user.createdAt,
});

const enforceRateLimitsAndCooldown = async ({ phone, purpose, ipAddress, config }) => {
  const windowStart = new Date(Date.now() - config.rateLimitWindowMs);

  // 1. Resend cooldown check on latest active challenge
  const latestChallenge = await OtpChallenge.findOne({
    phone,
    purpose,
    consumedAt: null,
    invalidatedAt: null,
  }).sort({ createdAt: -1 });

  if (
    latestChallenge &&
    latestChallenge.resendAvailableAt &&
    latestChallenge.resendAvailableAt.getTime() > Date.now()
  ) {
    const retryAfterSeconds = Math.ceil(
      (latestChallenge.resendAvailableAt.getTime() - Date.now()) / 1000
    );
    const err = new Error(
      `Please wait ${retryAfterSeconds} second(s) before requesting another OTP.`
    );
    err.statusCode = 429;
    err.retryAfterSeconds = retryAfterSeconds;
    throw err;
  }

  // 2. Per-phone rate limit
  const phoneCount = await OtpChallenge.countDocuments({
    phone,
    createdAt: { $gte: windowStart },
  });
  if (phoneCount >= config.maxRequestsPerPhone) {
    const err = new Error(
      "Too many OTP requests for this phone number. Please try again later."
    );
    err.statusCode = 429;
    throw err;
  }

  // 3. Per-IP rate limit
  if (ipAddress && ipAddress !== "unknown") {
    const ipCount = await OtpChallenge.countDocuments({
      ipAddress,
      createdAt: { $gte: windowStart },
    });
    if (ipCount >= config.maxRequestsPerIp) {
      const err = new Error(
        "Too many OTP requests from this network. Please try again later."
      );
      err.statusCode = 429;
      throw err;
    }
  }
};

/* =========================================================
   1. REQUEST / RESEND WHATSAPP OTP (LOGIN & GUEST CHECKOUT)
   POST /api/auth/whatsapp/request-otp
   - NEVER reveals whether phone belongs to an existing account
   - NEVER creates an account before OTP verification
   - NEVER logs or returns raw OTP
========================================================= */
export const requestWhatsappLoginOtp = async (req, res) => {
  try {
    const normalizedPhone = normalizeIndianPhone(req.body?.phone);
    if (!normalizedPhone || normalizedPhone.length < 12) {
      return res.status(400).json({
        message: "Please enter a valid 10-digit WhatsApp mobile number.",
      });
    }

    const config = getOtpConfig();
    const ipAddress = getClientIp(req);

    try {
      await enforceRateLimitsAndCooldown({
        phone: normalizedPhone,
        purpose: "login",
        ipAddress,
        config,
      });
    } catch (limitErr) {
      return res.status(limitErr.statusCode || 429).json({
        message: limitErr.message,
        retryAfterSeconds: limitErr.retryAfterSeconds,
      });
    }

    // Invalidate all older unconsumed login OTPs for this phone
    await OtpChallenge.updateMany(
      { phone: normalizedPhone, purpose: "login", consumedAt: null, invalidatedAt: null },
      { $set: { invalidatedAt: new Date() } }
    );

    const { otp, hashedOTP } = await generateSecureOTP();
    const now = Date.now();

    const challenge = await OtpChallenge.create({
      phone: normalizedPhone,
      purpose: "login",
      otpHash: hashedOTP,
      expiresAt: new Date(now + config.expirySeconds * 1000),
      resendAvailableAt: new Date(now + config.resendCooldownSeconds * 1000),
      maxAttempts: config.maxAttempts,
      ipAddress,
    });

    try {
      await getOtpSender()({
        phone: normalizedPhone,
        otp,
      });
    } catch (providerErr) {
      // Invalidate challenge if Happilee fails to deliver (never bypass authentication)
      challenge.invalidatedAt = new Date();
      await challenge.save();
      console.error("Happilee WhatsApp OTP delivery failed:", providerErr.message);
      return res.status(503).json({
        message: "Unable to send WhatsApp OTP right now. Please try again shortly.",
      });
    }

    return res.status(200).json({
      message: "WhatsApp OTP sent successfully.",
      expiresInSeconds: config.expirySeconds,
      resendCooldownSeconds: config.resendCooldownSeconds,
    });
  } catch (error) {
    console.error("requestWhatsappLoginOtp error:", error.message);
    return res.status(500).json({ message: "Failed to process OTP request." });
  }
};

/* =========================================================
   2. VERIFY WHATSAPP OTP & AUTO-REGISTER / AUTHENTICATE
   POST /api/auth/whatsapp/verify-otp
   Body: { phone, otp, name?, email? }
   - Verifies OTP hash, expiry, max attempts, replay protection
   - Authenticates existing customer OR automatically creates permanent customer account
   - Sets HTTP-only cookie + returns session token
========================================================= */
export const verifyWhatsappLoginOtp = async (req, res) => {
  try {
    const normalizedPhone = normalizeIndianPhone(req.body?.phone);
    const rawOtp = String(req.body?.otp || "").trim();
    const incomingName = String(req.body?.name || "").trim();
    const incomingEmail = String(req.body?.email || "").trim().toLowerCase();

    if (!normalizedPhone || normalizedPhone.length < 12) {
      return res.status(400).json({ message: "Valid 10-digit WhatsApp number is required." });
    }
    if (!/^\d{6}$/.test(rawOtp)) {
      return res.status(400).json({ message: "Please enter a valid 6-digit OTP." });
    }

    const challenge = await OtpChallenge.findOne({
      phone: normalizedPhone,
      purpose: "login",
      consumedAt: null,
      invalidatedAt: null,
    }).sort({ createdAt: -1 });

    if (!challenge) {
      return res.status(400).json({
        code: "OTP_NOT_FOUND",
        message: "No active OTP found. Please request a new WhatsApp OTP.",
      });
    }

    if (challenge.expiresAt.getTime() < Date.now()) {
      challenge.invalidatedAt = new Date();
      await challenge.save();
      return res.status(400).json({
        code: "OTP_EXPIRED",
        message: "OTP has expired. Please request a new WhatsApp OTP.",
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      challenge.invalidatedAt = new Date();
      await challenge.save();
      return res.status(429).json({
        code: "OTP_MAX_ATTEMPTS",
        message: "Too many invalid attempts. Please request a new WhatsApp OTP.",
      });
    }

    const isMatch = await bcrypt.compare(rawOtp, challenge.otpHash);
    if (!isMatch) {
      challenge.attempts += 1;
      if (challenge.attempts >= challenge.maxAttempts) {
        challenge.invalidatedAt = new Date();
      }
      await challenge.save();
      return res.status(400).json({
        code: "INVALID_OTP",
        message: "Invalid OTP. Please check the code sent on WhatsApp.",
      });
    }

    // Atomically mark OTP challenge consumed to prevent replay / concurrent double-verify
    const consumed = await OtpChallenge.findOneAndUpdate(
      { _id: challenge._id, consumedAt: null },
      { $set: { consumedAt: new Date() } },
      { new: true }
    );
    if (!consumed) {
      return res.status(400).json({
        code: "OTP_REPLAY",
        message: "This OTP has already been used. Please request a new OTP.",
      });
    }

    // Find existing non-deleted customer across normalized & legacy phone formats
    const candidates = getPhoneLookupCandidates(normalizedPhone);
    let user = await User.findOne({
      phone: { $in: candidates },
      isDeleted: { $ne: true },
    });

    let isNewCustomer = false;

    if (user) {
      if (user.isBanned) {
        return res.status(403).json({
          message: "Your account has been suspended.",
          reason: user.banReason || "No reason provided",
        });
      }

      // Mark phone verified and normalize stored format safely if no collision
      let needsSave = false;
      if (!user.isPhoneVerified) {
        user.isPhoneVerified = true;
        needsSave = true;
      }
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
        needsSave = true;
      }
      if (user.phone !== normalizedPhone) {
        const collision = await User.findOne({
          phone: normalizedPhone,
          _id: { $ne: user._id },
        });
        if (!collision) {
          user.phone = normalizedPhone;
          needsSave = true;
        }
      }
      if (needsSave) {
        await user.save();
      }
    } else {
      // Automatically create permanent customer account after verified OTP
      isNewCustomer = true;
      const newUserDoc = {
        name: incomingName || "MPACT Customer",
        phone: normalizedPhone,
        role: "customer",
        authMethod: "whatsapp_otp",
        isPhoneVerified: true,
        isEmailVerified: true,
      };

      // Only attach email if provided & not already claimed by another user
      if (incomingEmail && /^\S+@\S+\.\S+$/.test(incomingEmail)) {
        const existingEmailUser = await User.findOne({ email: incomingEmail });
        if (!existingEmailUser) {
          newUserDoc.email = incomingEmail;
        }
      }

      try {
        user = await User.create(newUserDoc);
      } catch (createErr) {
        // Concurrent OTP verification race safety: if unique index fired, re-fetch
        if (createErr.code === 11000) {
          user = await User.findOne({
            phone: { $in: candidates },
            isDeleted: { $ne: true },
          });
          isNewCustomer = false;
          if (!user) throw createErr;
        } else {
          throw createErr;
        }
      }
    }

    const token = signSessionToken(user);
    setSessionCookie(res, token);

    return res.status(200).json({
      message: isNewCustomer
        ? "WhatsApp verified and account created successfully."
        : "Logged in successfully.",
      isNewCustomer,
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("verifyWhatsappLoginOtp error:", error.message);
    return res.status(500).json({ message: "OTP verification failed." });
  }
};

/* =========================================================
   3. REQUEST OTP TO CHANGE VERIFIED MOBILE NUMBER (PROFILE)
   POST /api/auth/phone-change/request-otp
========================================================= */
export const requestPhoneChangeOtp = async (req, res) => {
  try {
    const newPhone = normalizeIndianPhone(req.body?.newPhone || req.body?.phone);
    if (!newPhone || newPhone.length < 12) {
      return res.status(400).json({
        message: "Please enter a valid 10-digit WhatsApp mobile number.",
      });
    }

    const currentNormalized = normalizeIndianPhone(req.user?.phone);
    if (newPhone === currentNormalized) {
      return res.status(400).json({
        message: "This mobile number is already registered on your account.",
      });
    }

    // Ensure new mobile number is NOT already associated with another active account
    const candidates = getPhoneLookupCandidates(newPhone);
    const existingOwner = await User.findOne({
      phone: { $in: candidates },
      _id: { $ne: req.user._id },
      isDeleted: { $ne: true },
    });

    if (existingOwner) {
      return res.status(409).json({
        message: "This mobile number is already associated with another MPACT account.",
      });
    }

    const config = getOtpConfig();
    const ipAddress = getClientIp(req);

    try {
      await enforceRateLimitsAndCooldown({
        phone: newPhone,
        purpose: "phone_change",
        ipAddress,
        config,
      });
    } catch (limitErr) {
      return res.status(limitErr.statusCode || 429).json({
        message: limitErr.message,
        retryAfterSeconds: limitErr.retryAfterSeconds,
      });
    }

    await OtpChallenge.updateMany(
      {
        userId: req.user._id,
        purpose: "phone_change",
        consumedAt: null,
        invalidatedAt: null,
      },
      { $set: { invalidatedAt: new Date() } }
    );

    const { otp, hashedOTP } = await generateSecureOTP();
    const now = Date.now();

    const challenge = await OtpChallenge.create({
      phone: newPhone,
      purpose: "phone_change",
      userId: req.user._id,
      otpHash: hashedOTP,
      expiresAt: new Date(now + config.expirySeconds * 1000),
      resendAvailableAt: new Date(now + config.resendCooldownSeconds * 1000),
      maxAttempts: config.maxAttempts,
      ipAddress,
    });

    try {
      await getOtpSender()({ phone: newPhone, otp });
    } catch (providerErr) {
      challenge.invalidatedAt = new Date();
      await challenge.save();
      return res.status(503).json({
        message: "Unable to send WhatsApp OTP to the new number right now.",
      });
    }

    return res.status(200).json({
      message: "Verification OTP sent to your new WhatsApp number.",
      expiresInSeconds: config.expirySeconds,
      resendCooldownSeconds: config.resendCooldownSeconds,
    });
  } catch (error) {
    console.error("requestPhoneChangeOtp error:", error.message);
    return res.status(500).json({ message: "Failed to request mobile number change OTP." });
  }
};

/* =========================================================
   4. VERIFY OTP & UPDATE VERIFIED MOBILE NUMBER
   POST /api/auth/phone-change/verify-otp
========================================================= */
export const verifyPhoneChangeOtp = async (req, res) => {
  try {
    const newPhone = normalizeIndianPhone(req.body?.newPhone || req.body?.phone);
    const rawOtp = String(req.body?.otp || "").trim();

    if (!newPhone || !/^\d{6}$/.test(rawOtp)) {
      return res.status(400).json({ message: "Valid mobile number and 6-digit OTP are required." });
    }

    const challenge = await OtpChallenge.findOne({
      phone: newPhone,
      purpose: "phone_change",
      userId: req.user._id,
      consumedAt: null,
      invalidatedAt: null,
    }).sort({ createdAt: -1 });

    if (!challenge) {
      return res.status(400).json({ message: "No active OTP found. Please request a new OTP." });
    }
    if (challenge.expiresAt.getTime() < Date.now()) {
      challenge.invalidatedAt = new Date();
      await challenge.save();
      return res.status(400).json({ message: "OTP has expired. Please request a new OTP." });
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      challenge.invalidatedAt = new Date();
      await challenge.save();
      return res.status(429).json({ message: "Too many invalid OTP attempts." });
    }

    const isMatch = await bcrypt.compare(rawOtp, challenge.otpHash);
    if (!isMatch) {
      challenge.attempts += 1;
      await challenge.save();
      return res.status(400).json({ message: "Invalid OTP." });
    }

    // Re-check uniqueness immediately before updating
    const candidates = getPhoneLookupCandidates(newPhone);
    const existingOwner = await User.findOne({
      phone: { $in: candidates },
      _id: { $ne: req.user._id },
      isDeleted: { $ne: true },
    });
    if (existingOwner) {
      return res.status(409).json({
        message: "This mobile number is already associated with another MPACT account.",
      });
    }

    const consumed = await OtpChallenge.findOneAndUpdate(
      { _id: challenge._id, consumedAt: null },
      { $set: { consumedAt: new Date() } },
      { new: true }
    );
    if (!consumed) {
      return res.status(400).json({ message: "OTP has already been used." });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.isDeleted) {
      return res.status(404).json({ message: "Account not found." });
    }

    user.phone = newPhone;
    user.isPhoneVerified = true;
    await user.save();

    return res.status(200).json({
      message: "Verified WhatsApp mobile number updated successfully.",
      user: serializeUser(user),
    });
  } catch (error) {
    console.error("verifyPhoneChangeOtp error:", error.message);
    return res.status(500).json({ message: "Failed to verify mobile number change." });
  }
};
