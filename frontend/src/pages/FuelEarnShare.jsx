import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  getSocialIconComponent,
  getStepIconComponent,
} from "../utils/fuelEarnShareIcons";

const DEFAULT_INSTAGRAM_URL =
  "https://www.instagram.com/mpact.in?utm_source=ig_web_button_share_sheet&knvt=ZDNlZDc0MzIxNw==";

const DEFAULT_CONFIG = {
  pageTitle: "Fuel • Share • Earn",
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
  socialLinks: [
    {
      icon: "instagram",
      handle: "@MPACT.IN",
      url: DEFAULT_INSTAGRAM_URL,
    },
  ],
  hashtags: ["#MPACT", "#MPACTPEANUTBUTTER"],
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isSafeHttpUrl = (url) =>
  Boolean(url && /^https?:\/\//i.test(String(url).trim()));

const renderHighlightedText = (text, highlight) => {
  if (!text) return null;
  const phrase = String(highlight || "").trim();
  if (!phrase) return text;

  const regex = new RegExp(`(${escapeRegex(phrase)})`, "gi");
  const parts = String(text).split(regex);
  if (parts.length === 1) return text;

  return parts.map((part, idx) =>
    part.toLowerCase() === phrase.toLowerCase() ? (
      <span key={idx} className="text-yellow-400 font-semibold">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

const renderStepDescription = (description, socialLinks = []) => {
  if (!description) return null;
  const validLinks = (socialLinks || []).filter(
    (s) => s?.handle?.trim() && isSafeHttpUrl(s?.url)
  );
  if (validLinks.length === 0) return description;

  // Sort longer handles first so substring handles don't split longer ones
  const sortedLinks = [...validLinks].sort(
    (a, b) => b.handle.trim().length - a.handle.trim().length
  );
  const pattern = sortedLinks
    .map((s) => escapeRegex(s.handle.trim()))
    .join("|");
  const regex = new RegExp(`(${pattern})`, "gi");
  const parts = String(description).split(regex);
  if (parts.length === 1) return description;

  return parts.map((part, idx) => {
    const matched = sortedLinks.find(
      (s) => s.handle.trim().toLowerCase() === part.toLowerCase()
    );
    if (!matched) {
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    }
    return (
      <a
        key={idx}
        href={matched.url.trim()}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-yellow-400 font-semibold underline decoration-yellow-400/60 underline-offset-4 hover:text-yellow-300 transition-colors"
      >
        {part}
        <ExternalLink size={12} />
      </a>
    );
  });
};

const FuelEarnShare = () => {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const fetchPageConfig = async () => {
      try {
        const { data } = await api.get("/api/fuel-earn-share");
        if (!cancelled && data) {
          let resolvedSocials = DEFAULT_CONFIG.socialLinks;
          if (Array.isArray(data.socialLinks)) {
            resolvedSocials = data.socialLinks;
          } else if (data.socialHandle && data.socialUrl) {
            resolvedSocials = [
              {
                icon: "instagram",
                handle: data.socialHandle,
                url: data.socialUrl,
              },
            ];
          }

          setConfig({
            pageTitle: data.pageTitle || DEFAULT_CONFIG.pageTitle,
            showCouponChecker: data.showCouponChecker !== false,
            couponInputPlaceholder:
              data.couponInputPlaceholder || DEFAULT_CONFIG.couponInputPlaceholder,
            couponButtonText:
              data.couponButtonText || DEFAULT_CONFIG.couponButtonText,
            headline: data.headline || DEFAULT_CONFIG.headline,
            introText:
              data.introText !== undefined
                ? data.introText
                : DEFAULT_CONFIG.introText,
            introHighlightText:
              data.introHighlightText !== undefined
                ? data.introHighlightText
                : DEFAULT_CONFIG.introHighlightText,
            steps: Array.isArray(data.steps) ? data.steps : DEFAULT_CONFIG.steps,
            socialButtonEnabled: data.socialButtonEnabled !== false,
            socialLinks: resolvedSocials,
            hashtags: Array.isArray(data.hashtags)
              ? data.hashtags
              : DEFAULT_CONFIG.hashtags,
          });
        }
      } catch (err) {
        console.error("Failed to fetch Fuel • Share • Earn config:", err);
      }
    };
    fetchPageConfig();
    return () => {
      cancelled = true;
    };
  }, []);

  const checkCoupon = async () => {
    if (!code.trim()) {
      toast.error("Please enter a coupon code");
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.post("/api/coupons/validate-fuel", {
        code: code.trim(),
      });
      setCoupon(data);
      toast.success("Coupon found!");
    } catch (err) {
      setCoupon(null);
      toast.error(err.response?.data?.message || "Invalid coupon");
    } finally {
      setLoading(false);
    }
  };

  const validSocialLinks = (config.socialLinks || []).filter(
    (s) => s?.handle?.trim() && isSafeHttpUrl(s?.url)
  );

  const showSocialBar =
    (config.socialButtonEnabled && validSocialLinks.length > 0) ||
    (Array.isArray(config.hashtags) && config.hashtags.length > 0);

  const stepGridCols =
    config.steps.length === 1
      ? "grid-cols-1 max-w-md mx-auto"
      : config.steps.length === 2 || config.steps.length === 4
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 md:grid-cols-3";

  return (
    <div className="min-h-screen bg-[#171717] text-white p-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl text-yellow-400 font-bold mb-6 text-center font-poppins">
          {config.pageTitle}
        </h1>

        {/* INPUT */}
        {config.showCouponChecker && (
          <div className="flex gap-2 mb-8">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") checkCoupon();
              }}
              placeholder={config.couponInputPlaceholder}
              className="flex-1 p-3 bg-black border border-yellow-400 rounded"
            />
            <button
              onClick={checkCoupon}
              disabled={loading}
              className="bg-yellow-400 text-black px-4 rounded font-bold cursor-pointer disabled:opacity-70"
            >
              {loading ? "Checking..." : config.couponButtonText}
            </button>
          </div>
        )}

        {/* PREMIUM COUPON HEADER */}
        <div className="text-center mb-10 relative">
          <h2 className="text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-yellow-400 via-yellow-300 to-yellow-500 bg-clip-text text-transparent font-poppins">
            {config.headline}
          </h2>

          <div className="mt-4 mb-6 flex justify-center">
            <div className="w-32 h-1 bg-gradient-to-r from-transparent via-yellow-400 to-transparent rounded-full"></div>
          </div>

          {/* PROMO CARD */}
          <div className="bg-gradient-to-b from-[#1f1f1f] to-[#141414] border border-yellow-400/30 rounded-2xl p-6 md:p-8 shadow-2xl max-w-3xl mx-auto text-center">
            {config.introText && (
              <p className="text-gray-200 text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
                {renderHighlightedText(
                  config.introText,
                  config.introHighlightText
                )}
              </p>
            )}

            {/* DYNAMIC STEPS GRID */}
            {config.steps.length > 0 && (
              <div className={`grid ${stepGridCols} gap-4 mt-6 text-left`}>
                {config.steps.map((step, index) => {
                  const IconComponent = getStepIconComponent(step.icon);
                  return (
                    <div
                      key={step._id || `${step.stepLabel}-${index}`}
                      className="bg-black/60 border border-yellow-400/20 rounded-xl p-4 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2 text-yellow-400">
                        <div className="w-8 h-8 rounded-lg bg-yellow-400/15 flex items-center justify-center shrink-0">
                          <IconComponent size={16} />
                        </div>
                        <span className="text-xs tracking-wider text-yellow-400/90 font-semibold">
                          {step.stepLabel}
                        </span>
                      </div>
                      <p className="text-gray-300 text-sm leading-relaxed">
                        {renderStepDescription(step.description, validSocialLinks)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* SOCIAL PROFILES & HASHTAGS BAR */}
            {showSocialBar && (
              <div className="mt-6 pt-5 border-t border-yellow-400/15 flex flex-wrap items-center justify-center gap-2.5">
                {config.socialButtonEnabled &&
                  validSocialLinks.map((social, idx) => {
                    const SocialIcon = getSocialIconComponent(social.icon);
                    return (
                      <a
                        key={social._id || `${social.handle}-${idx}`}
                        href={social.url.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-400 text-black font-bold text-sm hover:bg-yellow-300 transition-all shadow-md"
                      >
                        <SocialIcon size={15} />
                        <span>{social.handle}</span>
                        <ExternalLink size={13} />
                      </a>
                    );
                  })}

                {config.hashtags.map((tag, idx) => (
                  <span
                    key={`${tag}-${idx}`}
                    className="px-3.5 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/35 text-yellow-300 text-sm font-semibold"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* COUPON DETAILS */}
        {coupon && (
          <div className="bg-[#1f1f1f] p-6 rounded-lg border border-yellow-400/40 mb-8">
            <h2 className="text-2xl text-yellow-400 font-bold">{coupon.code}</h2>

            <p className="mt-2">
              Discount:{" "}
              {coupon.discountType === "percentage"
                ? `${coupon.discountValue}% OFF`
                : `₹${coupon.discountValue} OFF`}
            </p>

            <p className="mt-2 text-sm text-gray-400">
              Valid till: {new Date(coupon.expiryDate).toLocaleDateString()}
            </p>

            {coupon.applicableProducts?.length > 0 ? (
              <>
                <h3 className="mt-6 text-yellow-400 font-semibold">
                  Applicable Products
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-4">
                  {coupon.applicableProducts.map((item) => {
                    const product = item.product;
                    if (!product) return null;

                    return (
                      <div
                        key={product._id}
                        onClick={() => navigate(`/productspec/${product._id}`)}
                        className="bg-black border border-yellow-400/30 rounded-lg p-4 cursor-pointer hover:scale-105 transition"
                      >
                        <img
                          src={product.images?.[0]?.url}
                          alt={product.name}
                          className="w-full h-40 object-cover rounded"
                        />

                        <h4 className="mt-3 font-bold text-white">
                          {product.name}
                        </h4>

                        <p className="text-green-400 font-semibold">
                          ₹{product.price}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="mt-4 text-green-400 font-medium">
                Applies to all products
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default FuelEarnShare;
