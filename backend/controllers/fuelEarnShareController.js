import FuelEarnSharePage, {
  ALLOWED_SOCIAL_ICONS,
  ALLOWED_STEP_ICONS,
  DEFAULT_FUEL_EARN_SHARE_CONFIG,
} from "../models/FuelEarnSharePage.js";

const isValidHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const getOrCreateFuelEarnShareConfig = async () => {
  let doc = await FuelEarnSharePage.findOne({ key: "default" });
  if (!doc) {
    doc = await FuelEarnSharePage.create({
      ...DEFAULT_FUEL_EARN_SHARE_CONFIG,
      steps: DEFAULT_FUEL_EARN_SHARE_CONFIG.steps.map((s) => ({ ...s })),
      socialLinks: DEFAULT_FUEL_EARN_SHARE_CONFIG.socialLinks.map((s) => ({
        ...s,
      })),
      hashtags: [...DEFAULT_FUEL_EARN_SHARE_CONFIG.hashtags],
    });
  } else if (
    (!Array.isArray(doc.socialLinks) || doc.socialLinks.length === 0) &&
    doc.socialHandle &&
    doc.socialUrl
  ) {
    // Graceful migration for older documents created before socialLinks existed
    doc.socialLinks = [
      {
        icon: "instagram",
        handle: doc.socialHandle,
        url: doc.socialUrl,
      },
    ];
    await doc.save();
  }
  return doc;
};

/* =========================================================
   PUBLIC: GET FUEL • SHARE • EARN PAGE CONFIG
   GET /api/fuel-earn-share
========================================================= */
export const getFuelEarnShareConfig = async (req, res) => {
  try {
    const config = await getOrCreateFuelEarnShareConfig();
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* =========================================================
   ADMIN: UPDATE FUEL • SHARE • EARN PAGE CONFIG
   PUT /api/fuel-earn-share
========================================================= */
export const updateFuelEarnShareConfig = async (req, res) => {
  try {
    const config = await getOrCreateFuelEarnShareConfig();

    const {
      pageTitle,
      floatingButtonEnabled,
      floatingButtonText,
      showCouponChecker,
      couponInputPlaceholder,
      couponButtonText,
      headline,
      introText,
      introHighlightText,
      steps,
      socialButtonEnabled,
      socialHandle,
      socialUrl,
      socialLinks,
      hashtags,
    } = req.body || {};

    if (pageTitle !== undefined) {
      const cleaned = String(pageTitle).trim();
      if (!cleaned) {
        return res.status(400).json({ message: "Page title is required" });
      }
      config.pageTitle = cleaned.slice(0, 120);
    }

    if (floatingButtonEnabled !== undefined) {
      config.floatingButtonEnabled = Boolean(floatingButtonEnabled);
    }

    if (floatingButtonText !== undefined) {
      const cleaned = String(floatingButtonText).trim();
      config.floatingButtonText = (cleaned || config.pageTitle).slice(0, 60);
    }

    if (showCouponChecker !== undefined) {
      config.showCouponChecker = Boolean(showCouponChecker);
    }

    if (couponInputPlaceholder !== undefined) {
      config.couponInputPlaceholder = String(couponInputPlaceholder)
        .trim()
        .slice(0, 100);
    }

    if (couponButtonText !== undefined) {
      const cleaned = String(couponButtonText).trim();
      config.couponButtonText = (cleaned || "Check").slice(0, 40);
    }

    if (headline !== undefined) {
      const cleaned = String(headline).trim();
      if (!cleaned) {
        return res.status(400).json({ message: "Headline is required" });
      }
      config.headline = cleaned.slice(0, 160);
    }

    if (introText !== undefined) {
      config.introText = String(introText).trim().slice(0, 600);
    }

    if (introHighlightText !== undefined) {
      config.introHighlightText = String(introHighlightText).trim().slice(0, 120);
    }

    if (steps !== undefined) {
      if (!Array.isArray(steps)) {
        return res.status(400).json({ message: "Steps must be a list" });
      }
      if (steps.length > 6) {
        return res
          .status(400)
          .json({ message: "You can configure up to 6 steps" });
      }
      const sanitizedSteps = [];
      for (let i = 0; i < steps.length; i += 1) {
        const s = steps[i] || {};
        const stepLabel = String(s.stepLabel || "").trim().slice(0, 100);
        const description = String(s.description || "").trim().slice(0, 400);
        const icon = ALLOWED_STEP_ICONS.includes(s.icon) ? s.icon : "gift";

        if (!stepLabel || !description) {
          return res.status(400).json({
            message: `Step ${i + 1} must have both a title and a description`,
          });
        }
        sanitizedSteps.push({ stepLabel, description, icon });
      }
      config.steps = sanitizedSteps;
    }

    if (socialButtonEnabled !== undefined) {
      config.socialButtonEnabled = Boolean(socialButtonEnabled);
    }

    if (socialLinks !== undefined) {
      if (!Array.isArray(socialLinks)) {
        return res
          .status(400)
          .json({ message: "Social links must be a list" });
      }
      if (socialLinks.length > 10) {
        return res
          .status(400)
          .json({ message: "You can add up to 10 social profiles" });
      }
      const sanitizedSocials = [];
      for (let i = 0; i < socialLinks.length; i += 1) {
        const item = socialLinks[i] || {};
        const icon = ALLOWED_SOCIAL_ICONS.includes(item.icon)
          ? item.icon
          : "instagram";
        const handle = String(item.handle || "").trim().slice(0, 80);
        const url = String(item.url || "").trim().slice(0, 500);

        if (!handle || !url) {
          return res.status(400).json({
            message: `Social profile ${i + 1} must have both a label/handle and a URL`,
          });
        }
        if (!isValidHttpUrl(url)) {
          return res.status(400).json({
            message: `Social profile ${i + 1} URL must start with http:// or https://`,
          });
        }
        sanitizedSocials.push({ icon, handle, url });
      }
      config.socialLinks = sanitizedSocials;
      // Keep legacy primary fields synchronized with the first social profile
      config.socialHandle = sanitizedSocials[0]?.handle || "";
      config.socialUrl = sanitizedSocials[0]?.url || "";
    } else {
      if (socialHandle !== undefined) {
        config.socialHandle = String(socialHandle).trim().slice(0, 80);
      }

      if (socialUrl !== undefined) {
        const cleanedUrl = String(socialUrl).trim().slice(0, 500);
        if (cleanedUrl && !isValidHttpUrl(cleanedUrl)) {
          return res.status(400).json({
            message: "Social link URL must start with http:// or https://",
          });
        }
        config.socialUrl = cleanedUrl;
      }

      if (socialHandle !== undefined || socialUrl !== undefined) {
        if (config.socialHandle && config.socialUrl) {
          if (config.socialLinks?.length > 0) {
            config.socialLinks[0].handle = config.socialHandle;
            config.socialLinks[0].url = config.socialUrl;
          } else {
            config.socialLinks = [
              {
                icon: "instagram",
                handle: config.socialHandle,
                url: config.socialUrl,
              },
            ];
          }
        }
      }
    }

    if (hashtags !== undefined) {
      if (!Array.isArray(hashtags)) {
        return res.status(400).json({ message: "Hashtags must be a list" });
      }
      const cleanedTags = hashtags
        .map((tag) => String(tag || "").trim())
        .filter(Boolean)
        .slice(0, 12)
        .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`).slice(0, 60));
      config.hashtags = cleanedTags;
    }

    await config.save();

    res.json({
      message: "Fuel • Share • Earn page updated successfully",
      config,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* =========================================================
   ADMIN: RESET FUEL • SHARE • EARN PAGE TO DEFAULTS
   POST /api/fuel-earn-share/reset
========================================================= */
export const resetFuelEarnShareConfig = async (req, res) => {
  try {
    const config = await getOrCreateFuelEarnShareConfig();

    config.pageTitle = DEFAULT_FUEL_EARN_SHARE_CONFIG.pageTitle;
    config.floatingButtonEnabled =
      DEFAULT_FUEL_EARN_SHARE_CONFIG.floatingButtonEnabled;
    config.floatingButtonText = DEFAULT_FUEL_EARN_SHARE_CONFIG.floatingButtonText;
    config.showCouponChecker = DEFAULT_FUEL_EARN_SHARE_CONFIG.showCouponChecker;
    config.couponInputPlaceholder =
      DEFAULT_FUEL_EARN_SHARE_CONFIG.couponInputPlaceholder;
    config.couponButtonText = DEFAULT_FUEL_EARN_SHARE_CONFIG.couponButtonText;
    config.headline = DEFAULT_FUEL_EARN_SHARE_CONFIG.headline;
    config.introText = DEFAULT_FUEL_EARN_SHARE_CONFIG.introText;
    config.introHighlightText = DEFAULT_FUEL_EARN_SHARE_CONFIG.introHighlightText;
    config.steps = DEFAULT_FUEL_EARN_SHARE_CONFIG.steps.map((s) => ({ ...s }));
    config.socialButtonEnabled =
      DEFAULT_FUEL_EARN_SHARE_CONFIG.socialButtonEnabled;
    config.socialHandle = DEFAULT_FUEL_EARN_SHARE_CONFIG.socialHandle;
    config.socialUrl = DEFAULT_FUEL_EARN_SHARE_CONFIG.socialUrl;
    config.socialLinks = DEFAULT_FUEL_EARN_SHARE_CONFIG.socialLinks.map(
      (s) => ({ ...s })
    );
    config.hashtags = [...DEFAULT_FUEL_EARN_SHARE_CONFIG.hashtags];

    await config.save();

    res.json({
      message: "Fuel • Share • Earn page reset to defaults",
      config,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
