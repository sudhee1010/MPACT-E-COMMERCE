import Video from "../models/Video.js";
import { deleteFromCloudflare } from "../config/cloudflare.js";
import { getSocialFeed } from "../utils/socialFeedService.js";
import { parseExternalVideoLink } from "../utils/videoLinkParser.js";

const isValidHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

/**
 * @desc    Upload video file OR add external video link (YouTube Shorts, Instagram Reels, etc.)
 * @route   POST /api/videos
 * @access  Admin
 */
export const uploadVideo = async (req, res) => {
  try {
    const externalLink = String(
      req.body?.videoLink || req.body?.externalUrl || ""
    ).trim();
    const customThumb = String(req.body?.thumbnailUrl || "").trim();

    if (customThumb && !isValidHttpUrl(customThumb)) {
      return res
        .status(400)
        .json({ message: "Thumbnail URL must start with http:// or https://" });
    }

    // Mode 1: Uploaded video file
    if (req.file) {
      const video = await Video.create({
        title: req.body?.title || "",
        description: req.body?.description || "",
        platform: "upload",
        videoUrl: req.file.path,
        embedUrl: "",
        watchUrl: "",
        thumbnailUrl: customThumb,
        public_id: req.file.filename,
        order: Number(req.body?.order) || 0,
      });

      return res.status(201).json(video);
    }

    // Mode 2: External video link (YouTube Shorts, Instagram Reels, TikTok, Vimeo, Facebook, direct MP4)
    if (externalLink) {
      const parsed = parseExternalVideoLink(externalLink);
      if (parsed.error) {
        return res.status(400).json({ message: parsed.error });
      }

      const video = await Video.create({
        title: req.body?.title || "",
        description: req.body?.description || "",
        platform: parsed.platform,
        videoUrl: parsed.videoUrl,
        embedUrl: parsed.embedUrl,
        watchUrl: parsed.watchUrl,
        thumbnailUrl: customThumb || parsed.thumbnailUrl || "",
        public_id: "",
        order: Number(req.body?.order) || 0,
      });

      return res.status(201).json(video);
    }

    return res.status(400).json({
      message: "Please upload a video file or provide a valid video link",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Get active videos (Home Page) or all videos (Admin)
 * @route   GET /api/videos
 * @access  Public
 */
export const getVideos = async (req, res) => {
  try {
    const query = req.query.admin === "true" ? {} : { isActive: true };

    const videos = await Video.find(query).sort({ order: 1, createdAt: -1 });

    res.json(videos);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Get Home Page showcase videos: admin-curated CMS videos (uploaded + YouTube/Instagram/etc. links)
 *          prioritized first, topped up cleanly with automatic YouTube/Instagram social feed up to `limit`.
 * @route   GET /api/videos/social-feed
 * @access  Public
 */
export const getSocialVideos = async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 7, 1), 15);
    const forceRefresh = req.query.refresh === "true";

    // 1. Admin-curated active CMS videos (uploaded files + pasted YouTube Shorts / Instagram Reels / etc.)
    const dbVideos = await Video.find({ isActive: true })
      .sort({ order: 1, createdAt: -1 })
      .limit(limit);

    const mappedDbVideos = dbVideos.map((v) => ({
      _id: v._id,
      platform: v.platform || "upload",
      title: v.title || "",
      description: v.description || "",
      videoUrl: v.videoUrl || "",
      embedUrl: v.embedUrl || "",
      watchUrl: v.watchUrl || "",
      thumbnailUrl: v.thumbnailUrl || "",
      publishedAt: v.createdAt,
    }));

    let items = [...mappedDbVideos];
    let feedSources = {};
    let fetchedAt = new Date().toISOString();
    let cached = false;

    // 2. If fewer than `limit` CMS videos exist, top up from automatic social feed without duplicates
    if (items.length < limit) {
      const feed = await getSocialFeed({ limit, forceRefresh });
      feedSources = feed.sources || {};
      fetchedAt = feed.fetchedAt || fetchedAt;
      cached = Boolean(feed.cached);

      const seenUrls = new Set(
        items
          .flatMap((it) => [it.watchUrl, it.embedUrl, it.videoUrl])
          .filter(Boolean)
          .map((u) => String(u).trim().toLowerCase())
      );

      for (const feedItem of feed.items || []) {
        if (items.length >= limit) break;
        const keys = [feedItem.watchUrl, feedItem.embedUrl, feedItem.videoUrl]
          .filter(Boolean)
          .map((u) => String(u).trim().toLowerCase());
        if (keys.some((k) => seenUrls.has(k))) continue;
        keys.forEach((k) => seenUrls.add(k));
        items.push(feedItem);
      }
    }

    res.json({
      items,
      sources: {
        ...feedSources,
        cmsVideosCount: mappedDbVideos.length,
      },
      fetchedAt,
      cached,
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

    // Only attempt R2/Cloudflare deletion for uploaded video files
    if (video.public_id) {
      try {
        await deleteFromCloudflare(video.public_id, {
          resource_type: "video",
        });
      } catch (storageErr) {
        console.warn("Video storage delete warning:", storageErr.message);
      }
    }

    await video.deleteOne();

    res.json({ message: "Video deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
