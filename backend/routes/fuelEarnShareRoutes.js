import express from "express";
import {
  getFuelEarnShareConfig,
  updateFuelEarnShareConfig,
  resetFuelEarnShareConfig,
} from "../controllers/fuelEarnShareController.js";
import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";

const router = express.Router();

// Public: Fuel • Share • Earn storefront page & floating button
router.get("/", getFuelEarnShareConfig);

// Admin only: update or reset page content
router.put("/", protect, isAdmin, updateFuelEarnShareConfig);
router.post("/reset", protect, isAdmin, resetFuelEarnShareConfig);

export default router;
