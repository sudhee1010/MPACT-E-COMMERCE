import express from "express";
import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";
import uploadUserImage from "../middlewares/uploadUserImage.js";
import {
  registerUser,
  loginUser,
  sendOTP,
  verifyOTP, forgotPassword,
  resetPassword, sendPhoneOTP,
  verifyPhoneOTP,googleLogin,
  registerAdmin,logoutUser,getMyProfile,updatePassword,deleteMe,updateCustomerProfile, uploadProfileImage
} from "../controllers/authController.js";
import {
  getDeleteAccountEligibility,
  requestDeleteAccountOtp,
  confirmDeleteAccount,
} from "../controllers/accountDeletionController.js";
import {
  requestWhatsappLoginOtp,
  verifyWhatsappLoginOtp,
  requestPhoneChangeOtp,
  verifyPhoneChangeOtp,
} from "../controllers/whatsappAuthController.js";

const router = express.Router();

router.post("/register-user", registerUser);
router.post("/register-admin", registerAdmin);
router.post("/login", loginUser);
router.post("/whatsapp/request-otp", requestWhatsappLoginOtp);
router.post("/whatsapp/verify-otp", verifyWhatsappLoginOtp);
router.post("/phone-change/request-otp", protect, requestPhoneChangeOtp);
router.post("/phone-change/verify-otp", protect, verifyPhoneChangeOtp);
router.post("/send-otp", sendOTP);
router.post("/verify-otp", verifyOTP);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/phone/send-otp", sendPhoneOTP);
router.post("/phone/verify-otp", verifyPhoneOTP);
router.post("/google-login", googleLogin);
router.post("/logout", logoutUser);
router.get("/profile", protect, getMyProfile);
router.put("/update-password", protect, updatePassword);
router.get("/delete-account/eligibility", protect, getDeleteAccountEligibility);
router.post("/delete-account/request-otp", protect, requestDeleteAccountOtp);
router.post("/delete-account/confirm", protect, confirmDeleteAccount);
router.delete("/delete-me", protect, deleteMe);
router.put("/update-profile", protect, updateCustomerProfile);
router.put("/upload-profile-image", protect, uploadUserImage.single("profileImage"), uploadProfileImage);




export default router;
