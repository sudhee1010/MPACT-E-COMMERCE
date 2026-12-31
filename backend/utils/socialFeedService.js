import axios from "axios";

const DEFAULT_YOUTUBE_CHANNEL_ID = "UCxuHPkJv0GcCkMQqYwxK-_g";
const DEFAULT_INSTAGRAM_PROFILE_URL =
  "https://www.instagram.com/mpact.in?utm_source=ig_web_button_share_sheet&lqvp=ZDNlZDc0MzIxNw==";

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes auto-refresh cache

let cachedFeed = null;
let cacheTimestamp = 0;

export const clearSocialFeedCache = () => {
  cachedFeed = null;
  cacheTimestamp = 0;
};

const getShortsPlaylistId = (channelId) => {
  if (!channelId || !channelId.startsWith("UC")) return null;
  return `UUSH${channelId.slice(2)}`;
};

const getUploadsPlaylistId = (channelId) => {
  if (!channelId || !channelId.startsWith("UC")) return null;
  return `UU${channelId.slice(2)}`;
};

/**
 * Parse YouTube Atom RSS XML entries into normalized Short/Video objects.
 */
export const parseYouTubeRssXml = (xml, limit = 10) => {
  if (!xml || typeof xml !== "string") return [];
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  const items = [];

  for (const match of entries) {
    if (items.length >= limit) break;
    const block = match[1];
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim();
    if (!videoId) continue;

    const title =
      block.match(/<title>([^<]*)<\/title>/)?.[1]?.trim() || "MPACT YouTube Short";
    const publishedAt =
      block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() ||
      new Date().toISOString();
    const linkHref =
      block.match(/<link[^>]+href="([^"]+)"/)?.[1]?.trim() ||
      `https://www.youtube.com/shorts/${videoId}`;

    items.push({
      _id: `yt_${videoId}`,
      platform: "youtube",
      externalId: videoId,
      title,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`,
      watchUrl: linkHref.includes("/shorts/")
        ? linkHref
        : `https://www.youtube.com/shorts/${videoId}`,
      publishedAt,
    });
  }

  return items;
};

/**
 * Fetch latest YouTube Shorts from channel using YouTube Data API v3 (preferred)
 * with automatic fallback to YouTube Atom RSS feed.
 */
export const fetchYouTubeShorts = async ({
  channelId = process.env.YOUTUBE_CHANNEL_ID || DEFAULT_YOUTUBE_CHANNEL_ID,
  apiKey = process.env.YOUTUBE_API_KEY,
  limit = 10,
  httpClient = axios,
} = {}) => {
  if (!channelId) return [];

  // 1. Official YouTube Data API v3 (most reliable, 1 quota unit per call)
  if (apiKey) {
    const playlistIds = [
      getShortsPlaylistId(channelId),
      getUploadsPlaylistId(channelId),
    ].filter(Boolean);

    for (const playlistId of playlistIds) {
      try {
        const { data } = await httpClient.get(
          "https://www.googleapis.com/youtube/v3/playlistItems",
          {
            params: {
              part: "snippet",
              playlistId,
              maxResults: limit,
              key: apiKey,
            },
            timeout: 8000,
          }
        );

        const rawItems = data?.items || [];
        if (rawItems.length > 0) {
          return rawItems
            .map((item) => {
              const snippet = item.snippet || {};
              const videoId = snippet.resourceId?.videoId;
              if (!videoId) return null;

              const thumb =
                snippet.thumbnails?.maxres?.url ||
                snippet.thumbnails?.high?.url ||
                snippet.thumbnails?.medium?.url ||
                `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

              return {
                _id: `yt_${videoId}`,
                platform: "youtube",
                externalId: videoId,
                title: snippet.title || "MPACT YouTube Short",
                thumbnailUrl: thumb,
                embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`,
                watchUrl: `https://www.youtube.com/shorts/${videoId}`,
                publishedAt: snippet.publishedAt || new Date().toISOString(),
              };
            })
            .filter(Boolean);
        }
      } catch (err) {
        // If UUSH (Shorts-only playlist) returns 404, fall through to UU uploads playlist
        if (err.response?.status !== 404) {
          console.error(
            `YouTube API error (${playlistId}):`,
            err.response?.data?.error?.message || err.message
          );
        }
      }
    }
  }

  // 2. Public YouTube Atom RSS fallback (no API key needed when reachable)
  const rssUrls = [
    getShortsPlaylistId(channelId)
      ? `https://www.youtube.com/feeds/videos.xml?playlist_id=${getShortsPlaylistId(channelId)}`
      : null,
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
  ].filter(Boolean);

  for (const url of rssUrls) {
    try {
      const { data } = await httpClient.get(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        timeout: 8000,
      });
      const parsed = parseYouTubeRssXml(data, limit);
      if (parsed.length > 0) return parsed;
    } catch (err) {
      // Quietly continue to next fallback URL
    }
  }

  return [];
};

/**
 * Fetch latest Instagram Reels using the official Meta / Instagram Graph API.
 * Supports either:
 * - Instagram Login token (INSTAGRAM_ACCESS_TOKEN only -> graph.instagram.com/me/media)
 * - Facebook Page / IG Business token (INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_USER_ID -> graph.facebook.com/v21.0/{id}/media)
 */
export const fetchInstagramReels = async ({
  accessToken = process.env.INSTAGRAM_ACCESS_TOKEN,
  userId = process.env.INSTAGRAM_USER_ID,
  profileUrl = process.env.INSTAGRAM_PROFILE_URL || DEFAULT_INSTAGRAM_PROFILE_URL,
  limit = 10,
  httpClient = axios,
} = {}) => {
  if (!accessToken) return [];

  const endpoints = userId
    ? [
        `https://graph.facebook.com/v21.0/${userId}/media`,
        `https://graph.instagram.com/${userId}/media`,
      ]
    : ["https://graph.instagram.com/me/media"];

  for (const endpoint of endpoints) {
    try {
      const { data } = await httpClient.get(endpoint, {
        params: {
          fields:
            "id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp",
          limit: Math.max(limit * 2, 15),
          access_token: accessToken,
        },
        timeout: 8000,
      });

      const rawItems = data?.data || [];
      const reels = rawItems
        .filter(
          (item) =>
            item.media_type === "VIDEO" ||
            item.media_product_type === "REELS"
        )
        .slice(0, limit)
        .map((item) => ({
          _id: `ig_${item.id}`,
          platform: "instagram",
          externalId: item.id,
          title: item.caption || "MPACT Instagram Reel",
          videoUrl: item.media_url || "",
          thumbnailUrl: item.thumbnail_url || "",
          watchUrl: item.permalink || profileUrl,
          publishedAt: item.timestamp || new Date().toISOString(),
        }));

      if (reels.length > 0 || rawItems.length > 0) {
        return reels;
      }
    } catch (err) {
      console.error(
        `Instagram Graph API error (${endpoint}):`,
        err.response?.data?.error?.message || err.message
      );
    }
  }

  return [];
};

/**
 * Combine and interleave YouTube Shorts and Instagram Reels sorted newest-first,
 * ensuring both platforms are represented when both have content.
 */
export const mergeSocialFeeds = (youtubeItems = [], instagramItems = [], limit = 7) => {
  const sortNewest = (arr) =>
    [...arr].sort(
      (a, b) =>
        new Date(b.publishedAt || 0).getTime() -
        new Date(a.publishedAt || 0).getTime()
    );

  const yt = sortNewest(youtubeItems);
  const ig = sortNewest(instagramItems);

  const merged = [];
  let i = 0;
  let j = 0;

  while (merged.length < limit && (i < yt.length || j < ig.length)) {
    if (i < yt.length) merged.push(yt[i++]);
    if (merged.length < limit && j < ig.length) merged.push(ig[j++]);
  }

  return merged;
};

/**
 * Cached entry point for fetching YouTube Shorts + Instagram Reels.
 */
export const getSocialFeed = async ({
  limit = 7,
  forceRefresh = false,
  httpClient = axios,
} = {}) => {
  const now = Date.now();
  if (!forceRefresh && cachedFeed && now - cacheTimestamp < CACHE_TTL_MS) {
    return {
      ...cachedFeed,
      items: cachedFeed.items.slice(0, limit),
      cached: true,
    };
  }

  const youtubeChannelId =
    process.env.YOUTUBE_CHANNEL_ID || DEFAULT_YOUTUBE_CHANNEL_ID;
  const youtubeApiKey = process.env.YOUTUBE_API_KEY;
  const instagramAccessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  const instagramUserId = process.env.INSTAGRAM_USER_ID;

  const [youtubeItems, instagramItems] = await Promise.all([
    fetchYouTubeShorts({
      channelId: youtubeChannelId,
      apiKey: youtubeApiKey,
      limit: Math.max(limit, 10),
      httpClient,
    }),
    fetchInstagramReels({
      accessToken: instagramAccessToken,
      userId: instagramUserId,
      limit: Math.max(limit, 10),
      httpClient,
    }),
  ]);

  const items = mergeSocialFeeds(youtubeItems, instagramItems, Math.max(limit, 7));

  const result = {
    items,
    sources: {
      youtube: {
        channelId: youtubeChannelId,
        configured: Boolean(youtubeApiKey),
        count: youtubeItems.length,
      },
      instagram: {
        profileUrl:
          process.env.INSTAGRAM_PROFILE_URL || DEFAULT_INSTAGRAM_PROFILE_URL,
        configured: Boolean(instagramAccessToken),
        count: instagramItems.length,
      },
    },
    fetchedAt: new Date(now).toISOString(),
  };

  if (items.length > 0) {
    cachedFeed = result;
    cacheTimestamp = now;
  }

  return {
    ...result,
    items: result.items.slice(0, limit),
    cached: false,
  };
};
