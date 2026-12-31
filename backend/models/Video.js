import mongoose from "mongoose";

const videoSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      default: "",
    },
    platform: {
      type: String,
      enum: ["upload", "youtube", "instagram", "tiktok", "vimeo", "facebook", "direct"],
      default: "upload",
    },
    videoUrl: {
      type: String,
      default: "",
    },
    embedUrl: {
      type: String,
      default: "",
    },
    watchUrl: {
      type: String,
      default: "",
    },
    thumbnailUrl: {
      type: String,
      default: "",
    },
    public_id: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Video", videoSchema);
