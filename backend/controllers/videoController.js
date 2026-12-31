import Video from "../models/Video.js";
import { deleteFromCloudflare } from "../config/cloudflare.js";
import { getSocialFeed } from "../utils/socialFeedService.js";

/**
 * @desc    Upload video (Admin)
 * @route   POST /api/videos
 * @access  Admin
 */
export const uploadVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No video uploaded" });
    }

    const video = await Video.create({
      title: req.body.title,
      description: req.body.description,
      videoUrl: req.file.path,
      public_id: req.file.filename,
      order: req.body.order || 0
    });

    res.status(201).json(video);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Get active videos (Home Page)
 * @route   GET /api/videos
 * @access  Public
 */
export const getVideos = async (req, res) => {
  try {
    let query = {};

    // If admin request → show all videos
    if (req.query.admin === "true") {
      query = {};
    } else {
      // Public → only active videos
      query = { isActive: true };
    }

    const videos = await Video.find(query)
      .sort({ order: 1, createdAt: -1 });

    res.json(videos);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


/**
 * @desc    Get automatic YouTube Shorts + Instagram Reels feed (with fallback to uploaded videos)
 * @route   GET /api/videos/social-feed
 * @access  Public
 */
export const getSocialVideos = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 7, 1), 15);
    const forceRefresh = req.query.refresh === "true";

    const feed = await getSocialFeed({ limit, forceRefresh });
    let items = [...feed.items];
    let fallbackCount = 0;

    // If social feeds have fewer than `limit` items (e.g. API keys not yet added),
    // top up cleanly with active uploaded videos from the database.
    if (items.length < limit) {
      const dbVideos = await Video.find({ isActive: true })
        .sort({ order: 1, createdAt: -1 })
        .limit(limit - items.length);

      const mappedDbVideos = dbVideos.map((v) => ({
        _id: v._id,
        platform: "upload",
        title: v.title || "",
        description: v.description || "",
        videoUrl: v.videoUrl,
        thumbnailUrl: "",
        publishedAt: v.createdAt,
      }));

      fallbackCount = mappedDbVideos.length;
      items = [...items, ...mappedDbVideos];
    }

    res.json({
      items,
      sources: {
        ...feed.sources,
        uploadedFallbackCount: fallbackCount,
      },
      fetchedAt: feed.fetchedAt,
      cached: feed.cached,
    });
  } catch (error) {
    console.error("Social Feed Error:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Toggle video active status
 * @route   PUT /api/videos/:id/toggle
 * @access  Admin
 */
export const toggleVideoStatus = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    video.isActive = !video.isActive;
    await video.save();

    res.json(video);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Delete video
 * @route   DELETE /api/videos/:id
 * @access  Admin
 */
export const deleteVideo = async (req, res) => {
  try {
    const video = await Video.findById(req.params.id);
    if (!video) {
      return res.status(404).json({ message: "Video not found" });
    }

    await deleteFromCloudflare(video.public_id, {
      resource_type: "video"
    });

    await video.deleteOne();

    res.json({ message: "Video deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
