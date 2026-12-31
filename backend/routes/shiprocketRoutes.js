import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";
import {
  getServiceability,
  getCheckoutRates,
  trackOrderShipment,
  handleShiprocketWebhook,
  getShiprocketStatus,
  adminCreateShiprocketOrder,
  adminGetOrderCouriers,
  adminAssignAwb,
  adminSchedulePickup,
  adminGenerateLabel,
  adminGenerateManifest,
  adminCancelShipment,
} from "../controllers/shiprocketController.js";

const router = express.Router();

// Public pincode serviceability & ETD check (Product page & Checkout address)
router.get("/serviceability", getServiceability);

// Shiprocket real-time status webhook
router.post("/webhook", handleShiprocketWebhook);

// Authenticated customer endpoints
router.post("/checkout-rates", protect, getCheckoutRates);
router.get("/track/:orderId", protect, trackOrderShipment);

// Admin Shiprocket management endpoints
router.get("/admin/status", protect, isAdmin, getShiprocketStatus);
router.post("/admin/orders/:orderId/create", protect, isAdmin, adminCreateShiprocketOrder);
router.get("/admin/orders/:orderId/couriers", protect, isAdmin, adminGetOrderCouriers);
router.post("/admin/orders/:orderId/assign-awb", protect, isAdmin, adminAssignAwb);
router.post("/admin/orders/:orderId/pickup", protect, isAdmin, adminSchedulePickup);
router.post("/admin/orders/:orderId/label", protect, isAdmin, adminGenerateLabel);
router.post("/admin/orders/:orderId/manifest", protect, isAdmin, adminGenerateManifest);
router.post("/admin/orders/:orderId/cancel", protect, isAdmin, adminCancelShipment);

export default router;
