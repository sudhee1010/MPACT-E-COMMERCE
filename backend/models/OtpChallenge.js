import mongoose from "mongoose";

const otpChallengeSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["login", "phone_change", "account_delete"],
      default: "login",
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    resendAvailableAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    ipAddress: {
      type: String,
      default: "",
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    invalidatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Automatically purge expired OTP challenges after 24 hours (keeps short-term audit/rate-limit window)
otpChallengeSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });
otpChallengeSchema.index({ phone: 1, purpose: 1, createdAt: -1 });
otpChallengeSchema.index({ ipAddress: 1, createdAt: -1 });

export default mongoose.model("OtpChallenge", otpChallengeSchema);
