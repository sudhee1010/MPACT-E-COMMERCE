import mongoose from "mongoose";

export const ALLOWED_SOCIAL_ICONS = [
  "instagram",
  "facebook",
  "youtube",
  "x",
  "twitter",
  "whatsapp",
  "linkedin",
  "tiktok",
  "threads",
  "snapchat",
  "telegram",
  "pinterest",
  "reddit",
  "discord",
  "website",
];

export const ALLOWED_STEP_ICONS = [
  "camera",
  "instagram",
  "gift",
  "sparkles",
  "trophy",
  "share",
  "heart",
  "tag",
  "facebook",
  "youtube",
  "x",
  "twitter",
  "whatsapp",
  "tiktok",
  "threads",
  "website",
];

const DEFAULT_INSTAGRAM_URL =
  "https://www.instagram.com/mpact.in?utm_source=ig_web_button_share_sheet&knvt=ZDNlZDc0MzIxNw==";

export const DEFAULT_FUEL_EARN_SHARE_CONFIG = {
  key: "default",
  pageTitle: "Fuel • Share • Earn",
  floatingButtonEnabled: true,
  floatingButtonText: "Fuel • Share • Earn",
  showCouponChecker: true,
  couponInputPlaceholder: "Enter coupon code",
  couponButtonText: "Check",
  headline: "Unlock Your Performance Advantage",
  introText:
    "Show off your MPACT Peanut Butter moment — whether it's a gym snack, workout shot, or healthy treat!",
  introHighlightText: "MPACT Peanut Butter",
  steps: [
    {
      stepLabel: "STEP 01 · SNAP & SHARE",
      description:
        "Snap a photo or video with your MPACT Peanut Butter jar and share your genuine review.",
      icon: "camera",
    },
    {
      stepLabel: "STEP 02 · TAG US",
      description:
        "Tag @MPACT.IN on MPACT's Instagram and post it on your Story or Post.",
      icon: "instagram",
    },
    {
      stepLabel: "STEP 03 · EARN REWARDS",
      description: "Unlock exclusive rewards on your next order!",
      icon: "gift",
    },
  ],
  socialButtonEnabled: true,
  socialHandle: "@MPACT.IN",
  socialUrl: DEFAULT_INSTAGRAM_URL,
  socialLinks: [
    {
      icon: "instagram",
      handle: "@MPACT.IN",
      url: DEFAULT_INSTAGRAM_URL,
    },
  ],
  hashtags: ["#MPACT", "#MPACTPEANUTBUTTER"],
};

const stepSchema = new mongoose.Schema(
  {
    stepLabel: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    icon: {
      type: String,
      enum: ALLOWED_STEP_ICONS,
      default: "gift",
    },
  },
  { _id: true }
);

const socialLinkSchema = new mongoose.Schema(
  {
    icon: {
      type: String,
      enum: ALLOWED_SOCIAL_ICONS,
      default: "instagram",
    },
    handle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
  },
  { _id: true }
);

const fuelEarnSharePageSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    pageTitle: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.pageTitle,
      trim: true,
      maxlength: 120,
    },
    floatingButtonEnabled: {
      type: Boolean,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.floatingButtonEnabled,
    },
    floatingButtonText: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.floatingButtonText,
      trim: true,
      maxlength: 60,
    },
    showCouponChecker: {
      type: Boolean,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.showCouponChecker,
    },
    couponInputPlaceholder: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.couponInputPlaceholder,
      trim: true,
      maxlength: 100,
    },
    couponButtonText: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.couponButtonText,
      trim: true,
      maxlength: 40,
    },
    headline: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.headline,
      trim: true,
      maxlength: 160,
    },
    introText: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.introText,
      trim: true,
      maxlength: 600,
    },
    introHighlightText: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.introHighlightText,
      trim: true,
      maxlength: 120,
    },
    steps: {
      type: [stepSchema],
      default: () => DEFAULT_FUEL_EARN_SHARE_CONFIG.steps.map((s) => ({ ...s })),
    },
    socialButtonEnabled: {
      type: Boolean,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.socialButtonEnabled,
    },
    socialHandle: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.socialHandle,
      trim: true,
      maxlength: 80,
    },
    socialUrl: {
      type: String,
      default: DEFAULT_FUEL_EARN_SHARE_CONFIG.socialUrl,
      trim: true,
      maxlength: 500,
    },
    socialLinks: {
      type: [socialLinkSchema],
      default: () =>
        DEFAULT_FUEL_EARN_SHARE_CONFIG.socialLinks.map((s) => ({ ...s })),
    },
    hashtags: {
      type: [String],
      default: () => [...DEFAULT_FUEL_EARN_SHARE_CONFIG.hashtags],
    },
  },
  { timestamps: true }
);

export default mongoose.model("FuelEarnSharePage", fuelEarnSharePageSchema);
