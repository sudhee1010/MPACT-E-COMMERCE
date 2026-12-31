import express from "express";
import {
  getStoreSettings,
  updateStoreSettings,
} from "../controllers/storeSettingsController.js";
import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";

const router = express.Router();

// Public: checkout reads current shipping & COD settings
router.get("/", getStoreSettings);

// Admin only: update shipping & COD settings
router.put("/", protect, isAdmin, updateStoreSettings);

export default router;
