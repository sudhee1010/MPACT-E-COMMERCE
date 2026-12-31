import test from "node:test";
import assert from "node:assert/strict";
import {
  parseYouTubeRssXml,
  fetchYouTubeShorts,
  fetchInstagramReels,
  mergeSocialFeeds,
  clearSocialFeedCache,
} from "../utils/socialFeedService.js";
import { parseExternalVideoLink } from "../utils/videoLinkParser.js";

test("parseYouTubeRssXml extracts video IDs, titles, thumbnails, and Shorts links", () => {
  const sampleXml = `
    <feed>
      <entry>
        <yt:videoId>abc123XYZ</yt:videoId>
        <title>MPACT Peanut Butter Shake</title>
        <link rel="alternate" href="https://www.youtube.com/shorts/abc123XYZ"/>
        <published>2026-12-20T10:00:00+00:00</published>
      </entry>
      <entry>
        <yt:videoId>def456UVW</yt:videoId>
        <title>Post Workout Fuel</title>
        <link rel="alternate" href="https://www.youtube.com/watch?v=def456UVW"/>
        <published>2026-12-19T10:00:00+00:00</published>
      </entry>
    </feed>
  `;

  const items = parseYouTubeRssXml(sampleXml, 5);
  assert.equal(items.length, 2);
  assert.equal(items[0]._id, "yt_abc123XYZ");
  assert.equal(items[0].platform, "youtube");
  assert.equal(items[0].embedUrl, "https://www.youtube.com/embed/abc123XYZ?autoplay=1&playsinline=1&rel=0");
  assert.equal(items[0].thumbnailUrl, "https://i.ytimg.com/vi/abc123XYZ/hqdefault.jpg");
});

test("fetchYouTubeShorts uses YouTube Data API v3 Shorts playlist when API key is provided", async () => {
  const calls = [];
  const mockHttp = {
    async get(url, config) {
      calls.push({ url, params: config?.params });
      return {
        data: {
          items: [
            {
              snippet: {
                title: "New MPACT Short",
                publishedAt: "2026-12-21T08:00:00Z",
                resourceId: { videoId: "short001" },
                thumbnails: { high: { url: "https://i.ytimg.com/vi/short001/hqdefault.jpg" } },
              },
            },
          ],
        },
      };
    },
  };

  const items = await fetchYouTubeShorts({
    channelId: "UCxuHPkJv0GcCkMQqYwxK-_g",
    apiKey: "fake-api-key",
    limit: 5,
    httpClient: mockHttp,
  });

  assert.equal(items.length, 1);
  assert.equal(calls[0].params.playlistId, "UUSHxuHPkJv0GcCkMQqYwxK-_g");
  assert.equal(items[0].watchUrl, "https://www.youtube.com/shorts/short001");
});

test("fetchInstagramReels filters VIDEO/REELS items from Graph API", async () => {
  const mockHttp = {
    async get() {
      return {
        data: {
          data: [
            {
              id: "111",
              caption: "Static photo",
              media_type: "IMAGE",
              media_url: "https://cdn.example/img.jpg",
              permalink: "https://www.instagram.com/p/111/",
              timestamp: "2026-12-21T09:00:00+0000",
            },
            {
              id: "222",
              caption: "MPACT Reel #1",
              media_type: "VIDEO",
              media_product_type: "REELS",
              media_url: "https://cdn.example/reel1.mp4",
              thumbnail_url: "https://cdn.example/reel1.jpg",
              permalink: "https://www.instagram.com/reel/222/",
              timestamp: "2026-12-21T07:00:00+0000",
            },
          ],
        },
      };
    },
  };

  const reels = await fetchInstagramReels({
    accessToken: "fake-ig-token",
    limit: 5,
    httpClient: mockHttp,
  });

  assert.equal(reels.length, 1);
  assert.equal(reels[0]._id, "ig_222");
  assert.equal(reels[0].platform, "instagram");
  assert.equal(reels[0].videoUrl, "https://cdn.example/reel1.mp4");
  assert.equal(reels[0].thumbnailUrl, "https://cdn.example/reel1.jpg");
});

test("mergeSocialFeeds interleaves YouTube Shorts and Instagram Reels newest-first", () => {
  clearSocialFeedCache();
  const yt = [
    { _id: "yt_1", platform: "youtube", publishedAt: "2026-12-18T00:00:00Z" },
    { _id: "yt_2", platform: "youtube", publishedAt: "2026-12-21T00:00:00Z" },
  ];
  const ig = [
    { _id: "ig_1", platform: "instagram", publishedAt: "2026-12-20T00:00:00Z" },
    { _id: "ig_2", platform: "instagram", publishedAt: "2026-12-19T00:00:00Z" },
  ];

  const merged = mergeSocialFeeds(yt, ig, 7);
  assert.deepEqual(
    merged.map((x) => x._id),
    ["yt_2", "ig_1", "yt_1", "ig_2"]
  );
});

test("parseExternalVideoLink normalizes YouTube Shorts, Instagram Reels, TikTok, Vimeo, Facebook, and direct MP4 URLs", () => {
  const ytShort = parseExternalVideoLink("https://www.youtube.com/shorts/abc123XYZ?feature=share");
  assert.equal(ytShort.platform, "youtube");
  assert.equal(ytShort.embedUrl, "https://www.youtube.com/embed/abc123XYZ?autoplay=1&playsinline=1&rel=0");
  assert.equal(ytShort.watchUrl, "https://www.youtube.com/shorts/abc123XYZ");
  assert.equal(ytShort.thumbnailUrl, "https://i.ytimg.com/vi/abc123XYZ/hqdefault.jpg");

  const igReel = parseExternalVideoLink("https://www.instagram.com/reel/C8AbCdEf123/?igsh=xyz");
  assert.equal(igReel.platform, "instagram");
  assert.equal(igReel.embedUrl, "https://www.instagram.com/reel/C8AbCdEf123/embed/");
  assert.equal(igReel.watchUrl, "https://www.instagram.com/reel/C8AbCdEf123/");

  const tiktok = parseExternalVideoLink("https://www.tiktok.com/@mpact/video/7345678901234567890");
  assert.equal(tiktok.platform, "tiktok");
  assert.equal(tiktok.embedUrl, "https://www.tiktok.com/embed/v2/7345678901234567890");

  const vimeo = parseExternalVideoLink("https://vimeo.com/123456789");
  assert.equal(vimeo.platform, "vimeo");
  assert.equal(vimeo.embedUrl, "https://player.vimeo.com/video/123456789?autoplay=1");

  const fb = parseExternalVideoLink("https://www.facebook.com/reel/987654321");
  assert.equal(fb.platform, "facebook");
  assert.ok(fb.embedUrl.includes("facebook.com/plugins/video.php"));

  const direct = parseExternalVideoLink("https://cdn.mpact.fit/videos/promo.mp4");
  assert.equal(direct.platform, "direct");
  assert.equal(direct.videoUrl, "https://cdn.mpact.fit/videos/promo.mp4");

  const invalid = parseExternalVideoLink("javascript:alert(1)");
  assert.ok(invalid.error);

  const unsupported = parseExternalVideoLink("https://example.com/not-a-video");
  assert.ok(unsupported.error);
});
