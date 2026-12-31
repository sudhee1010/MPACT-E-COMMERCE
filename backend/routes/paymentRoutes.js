import express from "express";
import {
  createPaymentOrder,
  verifyPayment,
  createCodFeePaymentOrder,
  verifyCodFeePayment,
  markCodFeePaymentFailed,
  handleRazorpayWebhook,
} from "../controllers/paymentController.js";
import { protect } from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/create-order", protect, createPaymentOrder);
router.post("/verify", protect, verifyPayment);
router.post("/create-cod-fee-order", protect, createCodFeePaymentOrder);
router.post("/verify-cod-fee", protect, verifyCodFeePayment);
router.post("/cod-fee-failed", protect, markCodFeePaymentFailed);
router.post("/webhook", handleRazorpayWebhook);

export default router;
