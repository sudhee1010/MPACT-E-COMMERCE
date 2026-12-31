import mongoose from "mongoose";

const storeSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    shippingChargeEnabled: {
      type: Boolean,
      default: true,
    },
    shippingCharge: {
      type: Number,
      default: 40,
      min: 0,
    },
    codEnabled: {
      type: Boolean,
      default: true,
    },
    codFeeType: {
      type: String,
      enum: ["fixed", "percentage"],
      default: "fixed",
    },
    codCharge: {
      type: Number,
      default: 0,
      min: 0,
    },
    codPercentageFee: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
    },
    useDynamicShiprocketRates: {
      type: Boolean,
      default: true,
    },
    pickupLocation: {
      type: String,
      default: "",
      trim: true,
    },
    pickupPincode: {
      type: String,
      default: "",
      trim: true,
    },
    defaultPackageWeight: {
      type: Number,
      default: 0.5,
      min: 0.05,
    },
    defaultPackageLength: {
      type: Number,
      default: 15,
      min: 1,
    },
    defaultPackageBreadth: {
      type: Number,
      default: 15,
      min: 1,
    },
    defaultPackageHeight: {
      type: Number,
      default: 10,
      min: 1,
    },
  },
  { timestamps: true }
);

export default mongoose.model("StoreSettings", storeSettingsSchema);
