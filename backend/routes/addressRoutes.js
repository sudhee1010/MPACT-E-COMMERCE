import express from "express";
import {
  saveAddress,
  getMyAddress,
  getMyAddresses,
  updateAddressById,
  setDefaultAddress,
  deleteAddressById,
  getAllAddresses,
} from "../controllers/addressController.js";

import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";

const router = express.Router();

// USER
router.get("/", protect, getMyAddresses);
router.post("/", protect, saveAddress);
router.get("/me", protect, getMyAddress);
router.put("/:id", protect, updateAddressById);
router.patch("/:id/default", protect, setDefaultAddress);
router.delete("/:id", protect, deleteAddressById);

// ADMIN
router.get("/admin/all", protect, isAdmin, getAllAddresses);

export default router;
