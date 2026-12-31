import mongoose from "mongoose";
import Address from "../models/Address.js";

let legacyIndexChecked = false;

/**
 * Safely drops the legacy unique index on `userId` in MongoDB Atlas if it exists,
 * enabling multiple saved addresses per customer without manual DB downtime.
 */
const ensureMultiAddressIndex = async () => {
  if (legacyIndexChecked) return;
  legacyIndexChecked = true;
  try {
    const indexes = await Address.collection.indexes();
    const legacyUnique = indexes.find(
      (idx) => idx.name === "userId_1" && idx.unique === true
    );
    if (legacyUnique) {
      await Address.collection.dropIndex("userId_1");
    }
  } catch (err) {
    // Ignore if collection does not exist yet or index already dropped
  }
};

const validateAddressBody = (body = {}) => {
  if (!String(body.fullName || "").trim()) return "Full name is required";
  const digits = String(body.phoneNumber || "").replace(/\D/g, "");
  if (digits.length < 10) return "Enter a valid 10-digit phone number";
  if (!String(body.addressLine1 || "").trim()) return "Address Line 1 is required";
  if (!String(body.city || "").trim()) return "City is required";
  if (!String(body.state || "").trim()) return "State is required";
  if (!/^\d{6}$/.test(String(body.pincode || "").trim())) {
    return "Enter a valid 6-digit PIN code";
  }
  return null;
};

const sanitizeAddressFields = (body = {}) => ({
  addressType: ["Home", "Work", "Other"].includes(body.addressType)
    ? body.addressType
    : "Home",
  fullName: String(body.fullName || "").trim(),
  phoneNumber: String(body.phoneNumber || "").trim(),
  email: String(body.email || "").trim(),
  addressLine1: String(body.addressLine1 || "").trim(),
  addressLine2: String(body.addressLine2 || "").trim(),
  landmark: String(body.landmark || "").trim(),
  city: String(body.city || "").trim(),
  state: String(body.state || "").trim(),
  pincode: String(body.pincode || "").trim(),
  country: String(body.country || "India").trim() || "India",
});

// GET ALL SAVED ADDRESSES FOR LOGGED-IN USER
export const getMyAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });
    res.json({ addresses });
  } catch (error) {
    next(error);
  }
};

// GET PRIMARY/DEFAULT ADDRESS (BACKWARD COMPATIBLE)
export const getMyAddress = async (req, res, next) => {
  try {
    const address = await Address.findOne({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });

    if (!address) {
      return res.status(404).json({ message: "Address not found" });
    }

    res.json(address);
  } catch (error) {
    next(error);
  }
};

// CREATE NEW SAVED ADDRESS (DEDUPLICATES IDENTICAL EXISTING ENTRY)
export const saveAddress = async (req, res, next) => {
  try {
    await ensureMultiAddressIndex();

    const validationError = validateAddressBody(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const fields = sanitizeAddressFields(req.body);
    const existingCount = await Address.countDocuments({ userId: req.user._id });
    const shouldBeDefault = Boolean(req.body.isDefault) || existingCount === 0;

    // Check if an identical address already exists for this user (prevents checkout duplicates)
    const identical = await Address.findOne({
      userId: req.user._id,
      addressLine1: fields.addressLine1,
      city: fields.city,
      pincode: fields.pincode,
      phoneNumber: fields.phoneNumber,
    });

    if (identical) {
      if (shouldBeDefault) {
        await Address.updateMany(
          { userId: req.user._id, _id: { $ne: identical._id } },
          { $set: { isDefault: false } }
        );
      }
      Object.assign(identical, fields, {
        isDefault: shouldBeDefault ? true : identical.isDefault,
      });
      await identical.save();
      const addresses = await Address.find({ userId: req.user._id }).sort({
        isDefault: -1,
        updatedAt: -1,
      });
      return res.status(200).json({
        success: true,
        message: "Address updated successfully",
        address: identical,
        addresses,
      });
    }

    if (shouldBeDefault) {
      await Address.updateMany(
        { userId: req.user._id },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      userId: req.user._id,
      ...fields,
      isDefault: shouldBeDefault,
    });

    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });

    res.status(201).json({
      success: true,
      message: "Address saved successfully",
      address,
      addresses,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE EXISTING ADDRESS (OWNERSHIP ENFORCED)
export const updateAddressById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid address ID" });
    }

    const address = await Address.findById(id);
    if (!address) {
      return res.status(404).json({ message: "Address not found" });
    }

    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to edit this address" });
    }

    const validationError = validateAddressBody({
      ...address.toObject(),
      ...req.body,
    });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const fields = sanitizeAddressFields({ ...address.toObject(), ...req.body });
    Object.assign(address, fields);

    if (req.body.isDefault === true) {
      await Address.updateMany(
        { userId: req.user._id, _id: { $ne: address._id } },
        { $set: { isDefault: false } }
      );
      address.isDefault = true;
    }

    await address.save();

    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });

    res.json({
      success: true,
      message: "Address updated successfully",
      address,
      addresses,
    });
  } catch (error) {
    next(error);
  }
};

// SET DEFAULT ADDRESS (OWNERSHIP ENFORCED)
export const setDefaultAddress = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid address ID" });
    }

    const address = await Address.findById(id);
    if (!address) {
      return res.status(404).json({ message: "Address not found" });
    }

    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to modify this address" });
    }

    await Address.updateMany(
      { userId: req.user._id },
      { $set: { isDefault: false } }
    );
    address.isDefault = true;
    await address.save();

    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });

    res.json({
      success: true,
      message: "Default address updated",
      address,
      addresses,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE ADDRESS (OWNERSHIP ENFORCED)
export const deleteAddressById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid address ID" });
    }

    const address = await Address.findById(id);
    if (!address) {
      return res.status(404).json({ message: "Address not found" });
    }

    if (address.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to delete this address" });
    }

    const wasDefault = address.isDefault;
    await address.deleteOne();

    if (wasDefault) {
      const nextDefault = await Address.findOne({ userId: req.user._id }).sort({
        updatedAt: -1,
      });
      if (nextDefault) {
        nextDefault.isDefault = true;
        await nextDefault.save();
      }
    }

    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });

    res.json({
      success: true,
      message: "Address deleted successfully",
      addresses,
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN -> GET ALL ADDRESSES
export const getAllAddresses = async (req, res, next) => {
  try {
    const addresses = await Address.find()
      .populate("userId", "name email phone")
      .sort({ createdAt: -1 });

    res.json({
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    next(error);
  }
};
