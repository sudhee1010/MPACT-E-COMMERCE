/**
 * Parses YouTube Shorts / YouTube, Instagram Reels / Posts, TikTok, Vimeo,
 * Facebook Reels / Videos, and direct video URLs into normalized embed metadata.
 */
export const parseExternalVideoLink = (rawUrl) => {
  const cleaned = String(rawUrl || "").trim();
  if (!cleaned) {
    return { error: "Video link is required" };
  }

  let parsed;
  try {
    parsed = new URL(cleaned);
  } catch {
    return { error: "Please enter a valid http:// or https:// video URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { error: "Video link must start with http:// or https://" };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const pathname = parsed.pathname;

  // 1. YouTube Shorts / YouTube watch / youtu.be / embed
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtu.be" ||
    host === "youtube-nocookie.com"
  ) {
    let videoId = "";
    let isShort = false;

    if (host === "youtu.be") {
      videoId = pathname.split("/").filter(Boolean)[0] || "";
    } else if (pathname.startsWith("/shorts/")) {
      videoId = pathname.split("/").filter(Boolean)[1] || "";
      isShort = true;
    } else if (pathname.startsWith("/embed/")) {
      videoId = pathname.split("/").filter(Boolean)[1] || "";
    } else if (pathname.startsWith("/live/")) {
      videoId = pathname.split("/").filter(Boolean)[1] || "";
    } else {
      videoId = parsed.searchParams.get("v") || "";
    }

    videoId = videoId.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!videoId || videoId.length < 6) {
      return {
        error:
          "Could not extract a valid YouTube video ID from that link. Try a YouTube Shorts or watch URL.",
      };
    }

    return {
      platform: "youtube",
      videoUrl: "",
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`,
      watchUrl: isShort
        ? `https://www.youtube.com/shorts/${videoId}`
        : `https://www.youtube.com/watch?v=${videoId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  // 2. Instagram Reels / Posts / TV
  if (host === "instagram.com" || host === "instagr.am") {
    const match = pathname.match(/\/(reels?|p|tv)\/([a-zA-Z0-9_-]+)/i);
    if (!match) {
      return {
        error:
          "Could not extract a valid Instagram Reel or Post ID. Use a link like https://www.instagram.com/reel/.../",
      };
    }
    const kind = match[1].toLowerCase() === "reels" ? "reel" : match[1].toLowerCase();
    const shortcode = match[2];
    const canonicalWatch = `https://www.instagram.com/${kind}/${shortcode}/`;

    return {
      platform: "instagram",
      videoUrl: "",
      embedUrl: `https://www.instagram.com/${kind}/${shortcode}/embed/`,
      watchUrl: canonicalWatch,
      thumbnailUrl: "",
    };
  }

  // 3. TikTok
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
    const match = pathname.match(/\/video\/(\d+)/i);
    const videoId = match ? match[1] : "";
    return {
      platform: "tiktok",
      videoUrl: "",
      embedUrl: videoId ? `https://www.tiktok.com/embed/v2/${videoId}` : "",
      watchUrl: cleaned,
      thumbnailUrl: "",
    };
  }

  // 4. Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = pathname.match(/\/(?:video\/)?(\d+)/);
    if (!match) {
      return { error: "Could not extract a valid Vimeo video ID from that link." };
    }
    const videoId = match[1];
    return {
      platform: "vimeo",
      videoUrl: "",
      embedUrl: `https://player.vimeo.com/video/${videoId}?autoplay=1`,
      watchUrl: `https://vimeo.com/${videoId}`,
      thumbnailUrl: "",
    };
  }

  // 5. Facebook Reels / Watch / Videos
  if (host === "facebook.com" || host === "m.facebook.com" || host === "fb.watch") {
    return {
      platform: "facebook",
      videoUrl: "",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        cleaned
      )}&show_text=false&autoplay=1`,
      watchUrl: cleaned,
      thumbnailUrl: "",
    };
  }

  // 6. Direct video file URL (.mp4, .webm, .mov, .m4v, .ogg)
  if (/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(pathname)) {
    return {
      platform: "direct",
      videoUrl: cleaned,
      embedUrl: "",
      watchUrl: cleaned,
      thumbnailUrl: "",
    };
  }

  return {
    error:
      "Unsupported video link. Supported links: YouTube Shorts / YouTube, Instagram Reels / Posts, TikTok, Vimeo, Facebook Reels, or direct .mp4/.webm video URLs.",
  };
};
