import crypto from "crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Order from "../models/Order.js";
import Cart from "../models/Cart.js";
import Address from "../models/Address.js";
import { generateSecureOTP } from "../utils/otpHelper.js";
import { formatPhoneNumber } from "../utils/formatPhoneNumber.js";
import { formatOrderNumber } from "../utils/formatOrderId.js";
import { sendWhatsappOTP as defaultSendWhatsappOTP } from "../utils/sendWhatsappOTP.js";
import { deleteFromCloudflare } from "../config/cloudflare.js";

/**
 * MPACT Order lifecycle statuses:
 * Terminal (non-blocking): "delivered", "cancelled", "returned"
 * Active (strictly blocking): "initiated", "placed", "packed", "shipped", "return_requested"
 */
export const TERMINAL_ORDER_STATUSES = ["delivered", "cancelled", "returned"];
export const ACTIVE_ORDER_STATUSES = [
  "initiated",
  "placed",
  "packed",
  "shipped",
  "return_requested",
];

export const ACTIVE_ORDER_BLOCK_MESSAGE =
  "Account deletion is unavailable until all live orders are delivered or cancelled.";

const DELETE_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_DELETE_OTP_ATTEMPTS = 5;

let sendWhatsappOtpOverride = null;
export const __setSendWhatsappOtpForTests = (fn) => {
  sendWhatsappOtpOverride = fn;
};
const getSendWhatsappOtp = () => sendWhatsappOtpOverride || defaultSendWhatsappOTP;

const maskPhoneNumber = (phone = "") => {
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length < 4) return "****";
  return `${"*".repeat(Math.max(digits.length - 4, 2))}${digits.slice(-4)}`;
};

/**
 * Finds all non-terminal (active) orders belonging to a user.
 */
export const findActiveOrdersForUser = async (userId) => {
  return Order.find({
    user: userId,
    orderStatus: { $in: ACTIVE_ORDER_STATUSES },
  })
    .select("_id orderNumber orderStatus paymentMethod paymentStatus totalAmount createdAt")
    .sort({ createdAt: -1 });
};

const summarizeActiveOrders = (orders) =>
  orders.map((o) => ({
    _id: o._id,
    orderNumber: formatOrderNumber(o),
    orderStatus: o.orderStatus,
    totalAmount: o.totalAmount,
    createdAt: o.createdAt,
  }));

/* =========================================================
   CHECK ACCOUNT DELETION ELIGIBILITY
   GET /api/auth/delete-account/eligibility
========================================================= */
export const getDeleteAccountEligibility = async (req, res) => {
  try {
    const activeOrders = await findActiveOrdersForUser(req.user._id);

    if (activeOrders.length > 0) {
      return res.status(200).json({
        eligible: false,
        code: "ACTIVE_ORDERS_EXIST",
        activeOrderCount: activeOrders.length,
        activeOrders: summarizeActiveOrders(activeOrders),
        message: ACTIVE_ORDER_BLOCK_MESSAGE,
      });
    }

    return res.status(200).json({
      eligible: true,
      activeOrderCount: 0,
      activeOrders: [],
      maskedPhone: maskPhoneNumber(req.user?.phone),
      message: "Your account is eligible for deletion. Verify via WhatsApp OTP to proceed.",
    });
  } catch (error) {
    console.error("Delete eligibility check error:", error);
    return res.status(500).json({ message: error.message || "Failed to check eligibility" });
  }
};

/* =========================================================
   REQUEST WHATSAPP OTP FOR ACCOUNT DELETION (HAPPILEE)
   POST /api/auth/delete-account/request-otp
   - Rejects immediately if any active order exists.
   - Sends WhatsApp OTP via Happilee only when no active orders exist.
========================================================= */
export const requestDeleteAccountOtp = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.isDeleted) {
      return res.status(404).json({ message: "Account not found" });
    }

    // 1. Strict active-order check before sending OTP
    const activeOrders = await findActiveOrdersForUser(user._id);
    if (activeOrders.length > 0) {
      return res.status(409).json({
        code: "ACTIVE_ORDERS_EXIST",
        activeOrderCount: activeOrders.length,
        activeOrders: summarizeActiveOrders(activeOrders),
        message: ACTIVE_ORDER_BLOCK_MESSAGE,
      });
    }

    const formattedPhone = formatPhoneNumber(user.phone);
    if (!formattedPhone) {
      return res.status(400).json({
        message: "No valid WhatsApp phone number is registered on this account.",
      });
    }

    // 2. Generate & store hashed OTP with expiry
    const { otp, hashedOTP } = await generateSecureOTP();
    user.deleteOtp = hashedOTP;
    user.deleteOtpExpiry = new Date(Date.now() + DELETE_OTP_TTL_MS);
    user.deleteOtpAttempts = 0;
    await user.save();

    // 3. Send WhatsApp OTP through Happilee
    await getSendWhatsappOtp()({
      phone: formattedPhone,
      otp,
    });

    return res.status(200).json({
      message: "Verification OTP sent to your registered WhatsApp number.",
      maskedPhone: maskPhoneNumber(formattedPhone),
      expiresInSeconds: Math.floor(DELETE_OTP_TTL_MS / 1000),
    });
  } catch (error) {
    console.error("Request delete account OTP error:", error);
    return res.status(500).json({
      message: error.message || "Failed to send WhatsApp verification OTP",
    });
  }
};

/* =========================================================
   CONFIRM & EXECUTE ACCOUNT DELETION / ANONYMIZATION
   POST /api/auth/delete-account/confirm
   - Verifies OTP (rejects missing, invalid, expired, or excessive attempts)
   - Performs active-order check AGAIN immediately before deletion
   - Anonymizes user PII while preserving historical Order, Invoice & Payment records
========================================================= */
export const confirmDeleteAccount = async (req, res) => {
  try {
    const rawOtp = req.body?.otp;
    if (!rawOtp || !String(rawOtp).trim()) {
      return res.status(400).json({
        code: "OTP_REQUIRED",
        message: "WhatsApp verification OTP is required to delete your account.",
      });
    }

    const user = await User.findById(req.user._id).select("+deleteOtp");
    if (!user || user.isDeleted) {
      return res.status(404).json({ message: "Account not found" });
    }

    if (!user.deleteOtp || !user.deleteOtpExpiry) {
      return res.status(400).json({
        code: "OTP_NOT_REQUESTED",
        message: "Please request a WhatsApp OTP before confirming account deletion.",
      });
    }

    // Check OTP expiry
    if (new Date(user.deleteOtpExpiry).getTime() < Date.now()) {
      user.deleteOtp = undefined;
      user.deleteOtpExpiry = null;
      user.deleteOtpAttempts = 0;
      await user.save();
      return res.status(400).json({
        code: "OTP_EXPIRED",
        message: "OTP has expired. Please request a new WhatsApp OTP.",
      });
    }

    // Check max failed attempts
    if ((user.deleteOtpAttempts || 0) >= MAX_DELETE_OTP_ATTEMPTS) {
      user.deleteOtp = undefined;
      user.deleteOtpExpiry = null;
      await user.save();
      return res.status(429).json({
        code: "OTP_MAX_ATTEMPTS",
        message: "Too many invalid OTP attempts. Please request a new WhatsApp OTP.",
      });
    }

    // Verify OTP hash
    const isMatch = await bcrypt.compare(String(rawOtp).trim(), user.deleteOtp);
    if (!isMatch) {
      user.deleteOtpAttempts = (user.deleteOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({
        code: "INVALID_OTP",
        message: "Invalid OTP. Please enter the correct verification code.",
      });
    }

    // STRICT FINAL GATE: Re-check active orders IMMEDIATELY before deletion
    const activeOrders = await findActiveOrdersForUser(user._id);
    if (activeOrders.length > 0) {
      user.deleteOtp = undefined;
      user.deleteOtpExpiry = null;
      user.deleteOtpAttempts = 0;
      await user.save();
      return res.status(409).json({
        code: "ACTIVE_ORDERS_EXIST",
        activeOrderCount: activeOrders.length,
        activeOrders: summarizeActiveOrders(activeOrders),
        message: ACTIVE_ORDER_BLOCK_MESSAGE,
      });
    }

    // Clean up profile image in Cloudflare R2 (non-blocking)
    if (user.profileImage?.public_id) {
      try {
        await deleteFromCloudflare(user.profileImage.public_id);
      } catch (imgErr) {
        console.error("Failed to remove deleted user profile image:", imgErr.message);
      }
    }

    // Remove mutable PII collections (Cart & saved Address) while preserving Orders, Invoices & PaymentRecords
    await Promise.all([
      Cart.deleteMany({ user: user._id }),
      Address.deleteMany({ userId: user._id }),
    ]);

    // Anonymize User record in-place so historical Order references & invoices remain intact
    const suffix = user._id.toString();
    const randomPass = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10);

    user.isDeleted = true;
    user.deletedAt = new Date();
    user.name = "Deleted User";
    user.email = `deleted_${suffix}@deleted.mpact.local`;
    user.phone = `deleted_${suffix}`;
    user.address = "";
    user.profileImage = { url: "", public_id: "" };
    user.wishlist = [];
    user.password = randomPass;
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.deleteOtp = undefined;
    user.deleteOtpExpiry = null;
    user.deleteOtpAttempts = 0;

    await user.save();

    if (typeof res.clearCookie === "function") {
      res.clearCookie("token");
    }

    return res.status(200).json({
      message: "Your account has been permanently deleted.",
      deleted: true,
    });
  } catch (error) {
    console.error("Confirm delete account error:", error);
    return res.status(500).json({
      message: error.message || "Failed to delete account",
    });
  }
};
