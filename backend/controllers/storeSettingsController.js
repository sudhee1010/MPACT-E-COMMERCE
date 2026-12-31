import StoreSettings from "../models/StoreSettings.js";
import {
  MAX_COD_PERCENTAGE,
  calculateCodFee,
  roundCurrency,
} from "../utils/codFeeUtils.js";

const DEFAULT_SETTINGS = {
  shippingChargeEnabled: true,
  shippingCharge: 40,
  codEnabled: true,
  codFeeType: "fixed",
  codCharge: 0,
  codPercentageFee: 0,
  useDynamicShiprocketRates: true,
  pickupLocation: "",
  pickupPincode: "",
  defaultPackageWeight: 0.5,
  defaultPackageLength: 15,
  defaultPackageBreadth: 15,
  defaultPackageHeight: 10,
};

const serializeStoreSettings = (settings) => ({
  shippingChargeEnabled: settings.shippingChargeEnabled,
  shippingCharge: settings.shippingCharge,
  codEnabled: settings.codEnabled,
  codFeeType: settings.codFeeType === "percentage" ? "percentage" : "fixed",
  codCharge: settings.codCharge ?? 0,
  codFixedFee: settings.codCharge ?? 0,
  codPercentageFee: settings.codPercentageFee ?? 0,
  maxCodPercentage: MAX_COD_PERCENTAGE,
  useDynamicShiprocketRates: settings.useDynamicShiprocketRates ?? true,
  pickupLocation: settings.pickupLocation || "",
  pickupPincode: settings.pickupPincode || "",
  defaultPackageWeight: settings.defaultPackageWeight ?? 0.5,
  defaultPackageLength: settings.defaultPackageLength ?? 15,
  defaultPackageBreadth: settings.defaultPackageBreadth ?? 15,
  defaultPackageHeight: settings.defaultPackageHeight ?? 10,
  updatedAt: settings.updatedAt,
});

export const getOrCreateStoreSettings = async () => {
  let settings = await StoreSettings.findOne({ key: "default" });
  if (!settings) {
    settings = await StoreSettings.create({
      key: "default",
      ...DEFAULT_SETTINGS,
    });
  }
  return settings;
};

export const getEffectiveShippingCharge = (settings) => {
  if (!settings || !settings.shippingChargeEnabled) return 0;
  const amount = Number(settings.shippingCharge);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
};

export const getEffectiveCodCharge = (settings, subtotal = 0, discount = 0) => {
  if (!settings || !settings.codEnabled) return 0;
  const { codFee } = calculateCodFee({ settings, subtotal, discount });
  return codFee;
};

/* =========================================================
   GET STORE SETTINGS (PUBLIC - FOR CHECKOUT & ADMIN)
========================================================= */
export const getStoreSettings = async (req, res) => {
  try {
    const settings = await getOrCreateStoreSettings();
    res.json(serializeStoreSettings(settings));
  } catch (error) {
    console.error("Get Store Settings Error:", error);
    res.status(500).json({ message: "Failed to fetch store settings" });
  }
};

/* =========================================================
   UPDATE STORE SETTINGS (ADMIN ONLY)
========================================================= */
export const updateStoreSettings = async (req, res) => {
  try {
    const {
      shippingChargeEnabled,
      shippingCharge,
      codEnabled,
      codFeeType,
      codCharge,
      codFixedFee,
      codPercentageFee,
      useDynamicShiprocketRates,
      pickupLocation,
      pickupPincode,
      defaultPackageWeight,
      defaultPackageLength,
      defaultPackageBreadth,
      defaultPackageHeight,
    } = req.body;

    const settings = await getOrCreateStoreSettings();

    if (typeof shippingChargeEnabled === "boolean") {
      settings.shippingChargeEnabled = shippingChargeEnabled;
    }

    if (shippingCharge !== undefined) {
      const parsedShipping = Number(shippingCharge);
      if (!Number.isFinite(parsedShipping) || parsedShipping < 0) {
        return res
          .status(400)
          .json({ message: "Shipping charge must be a valid non-negative number" });
      }
      settings.shippingCharge = roundCurrency(parsedShipping);
    }

    if (typeof codEnabled === "boolean") {
      settings.codEnabled = codEnabled;
    }

    if (codFeeType !== undefined) {
      if (!["fixed", "percentage"].includes(codFeeType)) {
        return res
          .status(400)
          .json({ message: "COD fee type must be either 'fixed' or 'percentage'" });
      }
      settings.codFeeType = codFeeType;
    }

    const incomingFixedCod = codFixedFee !== undefined ? codFixedFee : codCharge;
    if (incomingFixedCod !== undefined) {
      const parsedCod = Number(incomingFixedCod);
      if (!Number.isFinite(parsedCod) || parsedCod < 0) {
        return res
          .status(400)
          .json({ message: "Fixed COD fee must be a valid non-negative number" });
      }
      settings.codCharge = roundCurrency(parsedCod);
    }

    if (codPercentageFee !== undefined) {
      const parsedPct = Number(codPercentageFee);
      if (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > MAX_COD_PERCENTAGE) {
        return res.status(400).json({
          message: `Percentage COD fee must be between 0% and ${MAX_COD_PERCENTAGE}%`,
        });
      }
      settings.codPercentageFee = roundCurrency(parsedPct);
    }

    if (typeof useDynamicShiprocketRates === "boolean") {
      settings.useDynamicShiprocketRates = useDynamicShiprocketRates;
    }

    if (pickupLocation !== undefined) {
      settings.pickupLocation = String(pickupLocation || "").trim();
    }

    if (pickupPincode !== undefined) {
      const cleanPin = String(pickupPincode || "").trim();
      if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
        return res
          .status(400)
          .json({ message: "Pickup pincode must be a valid 6-digit Indian pincode" });
      }
      settings.pickupPincode = cleanPin;
    }

    if (defaultPackageWeight !== undefined) {
      const parsed = Number(defaultPackageWeight);
      if (!Number.isFinite(parsed) || parsed < 0.05) {
        return res
          .status(400)
          .json({ message: "Default package weight must be at least 0.05 kg" });
      }
      settings.defaultPackageWeight = Math.round(parsed * 100) / 100;
    }

    if (defaultPackageLength !== undefined) {
      const parsed = Number(defaultPackageLength);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return res
          .status(400)
          .json({ message: "Default package length must be at least 1 cm" });
      }
      settings.defaultPackageLength = Math.round(parsed);
    }

    if (defaultPackageBreadth !== undefined) {
      const parsed = Number(defaultPackageBreadth);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return res
          .status(400)
          .json({ message: "Default package breadth must be at least 1 cm" });
      }
      settings.defaultPackageBreadth = Math.round(parsed);
    }

    if (defaultPackageHeight !== undefined) {
      const parsed = Number(defaultPackageHeight);
      if (!Number.isFinite(parsed) || parsed < 1) {
        return res
          .status(400)
          .json({ message: "Default package height must be at least 1 cm" });
      }
      settings.defaultPackageHeight = Math.round(parsed);
    }

    await settings.save();

    res.json({
      message: "Store settings updated successfully",
      settings: serializeStoreSettings(settings),
    });
  } catch (error) {
    console.error("Update Store Settings Error:", error);
    res.status(500).json({ message: "Failed to update store settings" });
  }
};
