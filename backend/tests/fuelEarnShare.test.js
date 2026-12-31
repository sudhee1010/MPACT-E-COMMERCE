import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import FuelEarnSharePage, {
  DEFAULT_FUEL_EARN_SHARE_CONFIG,
} from "../models/FuelEarnSharePage.js";
import {
  getFuelEarnShareConfig,
  updateFuelEarnShareConfig,
  resetFuelEarnShareConfig,
} from "../controllers/fuelEarnShareController.js";

let mongoServer;

const createReqRes = (body = {}) => {
  let statusCode = 200;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      this.statusCode = statusCode;
      return this;
    },
    payload: null,
    statusCode,
  };
  return { req: { body }, res };
};

test.before(async () => {
  mongoose.set("strictQuery", false);
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

test.after(async () => {
  await FuelEarnSharePage.deleteMany({});
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

test.beforeEach(async () => {
  await FuelEarnSharePage.deleteMany({});
});

test("returns default Fuel • Share • Earn config and supports admin customization (multi-socials & icons) + reset", async () => {
  const { req: getReq, res: getRes } = createReqRes();
  await getFuelEarnShareConfig(getReq, getRes);

  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.payload.pageTitle, DEFAULT_FUEL_EARN_SHARE_CONFIG.pageTitle);
  assert.equal(getRes.payload.headline, DEFAULT_FUEL_EARN_SHARE_CONFIG.headline);
  assert.equal(getRes.payload.steps.length, 3);
  assert.equal(getRes.payload.socialLinks.length, 1);
  assert.equal(getRes.payload.socialLinks[0].icon, "instagram");
  assert.deepEqual(
    getRes.payload.hashtags,
    DEFAULT_FUEL_EARN_SHARE_CONFIG.hashtags
  );

  // Admin updates content with multiple social profiles (Instagram, Facebook, YouTube, X, Twitter)
  const { req: putReq, res: putRes } = createReqRes({
    pageTitle: "MPACT Rewards Club",
    floatingButtonEnabled: false,
    floatingButtonText: "Win Rewards",
    showCouponChecker: false,
    couponInputPlaceholder: "Paste reward code",
    couponButtonText: "Verify",
    headline: "Share Your Fitness Journey",
    introText: "Post your MPACT Shake and win vouchers!",
    introHighlightText: "MPACT Shake",
    steps: [
      {
        stepLabel: "STEP 01 · POST",
        description: "Upload a reel with your order.",
        icon: "youtube",
      },
      {
        stepLabel: "STEP 02 · CLAIM",
        description: "Tag @MPACT.FIT to unlock cashback.",
        icon: "x",
      },
    ],
    socialButtonEnabled: true,
    socialLinks: [
      {
        icon: "instagram",
        handle: "@MPACT.FIT",
        url: "https://instagram.com/mpact.fit",
      },
      {
        icon: "facebook",
        handle: "MPACT Official",
        url: "https://facebook.com/mpactfit",
      },
      {
        icon: "youtube",
        handle: "MPACT Fitness",
        url: "https://youtube.com/@mpactfit",
      },
      {
        icon: "x",
        handle: "@mpact_fit",
        url: "https://x.com/mpact_fit",
      },
      {
        icon: "twitter",
        handle: "@mpact_legacy",
        url: "https://twitter.com/mpact_legacy",
      },
    ],
    hashtags: ["MPACTFIT", "#PROTEIN"],
  });
  await updateFuelEarnShareConfig(putReq, putRes);

  assert.equal(putRes.statusCode, 200);
  assert.equal(putRes.payload.config.pageTitle, "MPACT Rewards Club");
  assert.equal(putRes.payload.config.floatingButtonEnabled, false);
  assert.equal(putRes.payload.config.showCouponChecker, false);
  assert.equal(putRes.payload.config.steps.length, 2);
  assert.equal(putRes.payload.config.steps[0].icon, "youtube");
  assert.equal(putRes.payload.config.socialLinks.length, 5);
  assert.deepEqual(
    putRes.payload.config.socialLinks.map((s) => s.icon),
    ["instagram", "facebook", "youtube", "x", "twitter"]
  );
  assert.equal(putRes.payload.config.socialHandle, "@MPACT.FIT");
  assert.deepEqual(putRes.payload.config.hashtags, ["#MPACTFIT", "#PROTEIN"]);

  // Admin resets to defaults
  const { req: resetReq, res: resetRes } = createReqRes();
  await resetFuelEarnShareConfig(resetReq, resetRes);

  assert.equal(resetRes.statusCode, 200);
  assert.equal(
    resetRes.payload.config.pageTitle,
    DEFAULT_FUEL_EARN_SHARE_CONFIG.pageTitle
  );
  assert.equal(resetRes.payload.config.floatingButtonEnabled, true);
  assert.equal(resetRes.payload.config.steps.length, 3);
  assert.equal(resetRes.payload.config.socialLinks.length, 1);
  assert.equal(resetRes.payload.config.socialLinks[0].icon, "instagram");
});

test("rejects invalid Fuel • Share • Earn admin updates (empty title, unsafe URL, incomplete step, bad socialLink)", async () => {
  const { req: r1, res: res1 } = createReqRes({ pageTitle: "   " });
  await updateFuelEarnShareConfig(r1, res1);
  assert.equal(res1.statusCode, 400);

  const { req: r2, res: res2 } = createReqRes({
    socialUrl: "javascript:alert(1)",
  });
  await updateFuelEarnShareConfig(r2, res2);
  assert.equal(res2.statusCode, 400);

  const { req: r3, res: res3 } = createReqRes({
    steps: [{ stepLabel: "STEP 01", description: "" }],
  });
  await updateFuelEarnShareConfig(r3, res3);
  assert.equal(res3.statusCode, 400);

  const { req: r4, res: res4 } = createReqRes({
    socialLinks: [{ icon: "youtube", handle: "MPACT", url: "javascript:alert(1)" }],
  });
  await updateFuelEarnShareConfig(r4, res4);
  assert.equal(res4.statusCode, 400);

  const { req: r5, res: res5 } = createReqRes({
    socialLinks: [{ icon: "facebook", handle: "", url: "https://facebook.com/mpact" }],
  });
  await updateFuelEarnShareConfig(r5, res5);
  assert.equal(res5.statusCode, 400);
});
