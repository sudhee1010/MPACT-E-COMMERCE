import express from "express";
import {
  uploadVideo,
  getVideos,
  getSocialVideos,
  toggleVideoStatus,
  deleteVideo,
} from "../controllers/videoController.js";

import upload from "../middlewares/uploadVideo.js";
import { protect } from "../middlewares/authMiddleware.js";
import { isAdmin } from "../middlewares/adminMiddleware.js";

const router = express.Router();

// Public (Home Page)
router.get("/social-feed", getSocialVideos);
router.get("/", getVideos);

// Admin (accepts either multipart video upload OR JSON videoLink)
router.post("/", protect, isAdmin, upload.single("video"), uploadVideo);
router.put("/:id/toggle", protect, isAdmin, toggleVideoStatus);
router.delete("/:id", protect, isAdmin, deleteVideo);

export default router;
