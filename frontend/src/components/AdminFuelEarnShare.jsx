import React, { useEffect, useState } from "react";
import {
  Gift,
  Save,
  RefreshCw,
  RotateCcw,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Sparkles,
  Trophy,
  Ticket,
  X,
  Share2,
} from "lucide-react";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  SOCIAL_ICON_OPTIONS,
  STEP_ICON_OPTIONS,
  getSocialOptionMeta,
} from "../utils/fuelEarnShareIcons";

const DEFAULT_INSTAGRAM_URL =
  "https://www.instagram.com/mpact.in?utm_source=ig_web_button_share_sheet&knvt=ZDNlZDc0MzIxNw==";

const DEFAULT_FORM = {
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
  socialLinks: [
    {
      icon: "instagram",
      handle: "@MPACT.IN",
      url: DEFAULT_INSTAGRAM_URL,
    },
  ],
  hashtags: ["#MPACT", "#MPACTPEANUTBUTTER"],
};

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-yellow-400/60 ${
        checked ? "bg-yellow-400" : "bg-gray-700"
      }`}
      style={{ width: "52px" }}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow transition-transform duration-200 ${
          checked ? "translate-x-6 bg-black" : "translate-x-1 bg-gray-300"
        }`}
      />
    </button>
  );
}

function IconPickerGrid({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const IconComp = opt.Icon;
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            title={opt.label}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              selected
                ? "bg-yellow-400 text-black border-yellow-400 font-bold shadow-sm"
                : "bg-[#0f0f0f] text-gray-300 border-gray-700 hover:border-yellow-400/60 hover:text-yellow-300"
            }`}
          >
            <IconComp size={14} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const mapResponseToForm = (data = {}) => {
  let socialLinks = [];
  if (Array.isArray(data.socialLinks)) {
    socialLinks = data.socialLinks.map((s) => ({
      icon: s.icon || "instagram",
      handle: s.handle || "",
      url: s.url || "",
    }));
  } else if (data.socialHandle || data.socialUrl) {
    socialLinks = [
      {
        icon: "instagram",
        handle: data.socialHandle || "@MPACT.IN",
        url: data.socialUrl || DEFAULT_INSTAGRAM_URL,
      },
    ];
  } else {
    socialLinks = DEFAULT_FORM.socialLinks.map((s) => ({ ...s }));
  }

  return {
    pageTitle: data.pageTitle ?? DEFAULT_FORM.pageTitle,
    floatingButtonEnabled: data.floatingButtonEnabled !== false,
    floatingButtonText: data.floatingButtonText ?? DEFAULT_FORM.floatingButtonText,
    showCouponChecker: data.showCouponChecker !== false,
    couponInputPlaceholder:
      data.couponInputPlaceholder ?? DEFAULT_FORM.couponInputPlaceholder,
    couponButtonText: data.couponButtonText ?? DEFAULT_FORM.couponButtonText,
    headline: data.headline ?? DEFAULT_FORM.headline,
    introText: data.introText ?? DEFAULT_FORM.introText,
    introHighlightText: data.introHighlightText ?? DEFAULT_FORM.introHighlightText,
    steps:
      Array.isArray(data.steps) && data.steps.length > 0
        ? data.steps.map((s) => ({
            stepLabel: s.stepLabel || "",
            description: s.description || "",
            icon: s.icon || "gift",
          }))
        : Array.isArray(data.steps)
        ? []
        : DEFAULT_FORM.steps.map((s) => ({ ...s })),
    socialButtonEnabled: data.socialButtonEnabled !== false,
    socialLinks,
    hashtags: Array.isArray(data.hashtags)
      ? [...data.hashtags]
      : [...DEFAULT_FORM.hashtags],
  };
};

export function AdminFuelEarnShare({ embedded = false }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [newHashtag, setNewHashtag] = useState("");

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/api/fuel-earn-share");
      setForm(mapResponseToForm(data));
    } catch (error) {
      console.error("Failed to load Fuel • Share • Earn config:", error);
      toast.error("Failed to load Fuel • Share • Earn page settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  /* ── Steps handlers ── */
  const updateStep = (index, field, value) => {
    setForm((prev) => {
      const nextSteps = [...prev.steps];
      nextSteps[index] = { ...nextSteps[index], [field]: value };
      return { ...prev, steps: nextSteps };
    });
  };

  const addStep = () => {
    if (form.steps.length >= 6) {
      toast.error("You can add up to 6 steps");
      return;
    }
    const nextNum = String(form.steps.length + 1).padStart(2, "0");
    setForm((prev) => ({
      ...prev,
      steps: [
        ...prev.steps,
        {
          stepLabel: `STEP ${nextNum} · NEW STEP`,
          description: "",
          icon: "sparkles",
        },
      ],
    }));
  };

  const removeStep = (index) => {
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== index),
    }));
  };

  const moveStep = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= form.steps.length) return;
    setForm((prev) => {
      const next = [...prev.steps];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, steps: next };
    });
  };

  /* ── Social Profiles handlers ── */
  const addSocialLink = () => {
    if (form.socialLinks.length >= 10) {
      toast.error("You can add up to 10 social profiles");
      return;
    }
    // Suggest the first unused social platform icon
    const usedIcons = new Set(form.socialLinks.map((s) => s.icon));
    const nextOption =
      SOCIAL_ICON_OPTIONS.find((opt) => !usedIcons.has(opt.value)) ||
      SOCIAL_ICON_OPTIONS[0];
    setForm((prev) => ({
      ...prev,
      socialLinks: [
        ...prev.socialLinks,
        {
          icon: nextOption.value,
          handle: "",
          url: "",
        },
      ],
    }));
  };

  const updateSocialLink = (index, field, value) => {
    setForm((prev) => {
      const next = [...prev.socialLinks];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, socialLinks: next };
    });
  };

  const removeSocialLink = (index) => {
    setForm((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== index),
    }));
  };

  const moveSocialLink = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= form.socialLinks.length) return;
    setForm((prev) => {
      const next = [...prev.socialLinks];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, socialLinks: next };
    });
  };

  /* ── Hashtags handlers ── */
  const addHashtag = () => {
    const raw = newHashtag.trim();
    if (!raw) return;
    if (form.hashtags.length >= 12) {
      toast.error("Maximum 12 hashtags allowed");
      return;
    }
    const formatted = raw.startsWith("#") ? raw : `#${raw}`;
    if (form.hashtags.some((t) => t.toLowerCase() === formatted.toLowerCase())) {
      toast.error("Hashtag already added");
      return;
    }
    setForm((prev) => ({ ...prev, hashtags: [...prev.hashtags, formatted] }));
    setNewHashtag("");
  };

  const removeHashtag = (index) => {
    setForm((prev) => ({
      ...prev,
      hashtags: prev.hashtags.filter((_, i) => i !== index),
    }));
  };

  /* ── Save & Reset ── */
  const handleSave = async (e) => {
    e.preventDefault();

    if (!form.pageTitle.trim()) {
      toast.error("Page title is required");
      return;
    }
    if (!form.headline.trim()) {
      toast.error("Headline is required");
      return;
    }
    for (let i = 0; i < form.steps.length; i += 1) {
      if (!form.steps[i].stepLabel.trim() || !form.steps[i].description.trim()) {
        toast.error(`Step ${i + 1} needs both a title and a description`);
        return;
      }
    }
    for (let i = 0; i < form.socialLinks.length; i += 1) {
      const s = form.socialLinks[i];
      if (!s.handle.trim() || !s.url.trim()) {
        toast.error(`Social profile #${i + 1} needs both a handle/label and a URL`);
        return;
      }
      if (!/^https?:\/\//i.test(s.url.trim())) {
        toast.error(
          `Social profile #${i + 1} URL must start with http:// or https://`
        );
        return;
      }
    }

    try {
      setSaving(true);
      const cleanedSocials = form.socialLinks.map((s) => ({
        icon: s.icon || "instagram",
        handle: s.handle.trim(),
        url: s.url.trim(),
      }));

      const { data } = await api.put("/api/fuel-earn-share", {
        ...form,
        pageTitle: form.pageTitle.trim(),
        floatingButtonText: form.floatingButtonText.trim(),
        couponInputPlaceholder: form.couponInputPlaceholder.trim(),
        couponButtonText: form.couponButtonText.trim(),
        headline: form.headline.trim(),
        introText: form.introText.trim(),
        introHighlightText: form.introHighlightText.trim(),
        socialHandle: cleanedSocials[0]?.handle || "",
        socialUrl: cleanedSocials[0]?.url || "",
        socialLinks: cleanedSocials,
        steps: form.steps.map((s) => ({
          stepLabel: s.stepLabel.trim(),
          description: s.description.trim(),
          icon: s.icon,
        })),
      });

      if (data?.config) {
        setForm(mapResponseToForm(data.config));
      }
      toast.success("Fuel • Share • Earn page saved!");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to save Fuel • Share • Earn settings"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (
      !window.confirm(
        "Reset the Fuel • Share • Earn page back to its default content?"
      )
    ) {
      return;
    }
    try {
      setResetting(true);
      const { data } = await api.post("/api/fuel-earn-share/reset");
      if (data?.config) {
        setForm(mapResponseToForm(data.config));
      }
      toast.success("Reset to default content");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reset content");
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-gray-300 flex items-center gap-3">
        <RefreshCw size={20} className="animate-spin text-yellow-400" />
        <span>Loading Fuel • Share • Earn page settings...</span>
      </div>
    );
  }

  return (
    <div className={`${embedded ? "" : "max-w-4xl mx-auto"} space-y-6 text-white`}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-yellow-400">
            Fuel • Share • Earn Page Customization
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Customize the title, coupon bar, promo copy, reward steps, social
            profiles, icons, and hashtags displayed on the customer Fuel • Share •
            Earn page.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/fuel-earn-share"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1a1a1a] border border-gray-700 hover:border-yellow-400 text-xs font-semibold text-gray-200 hover:text-yellow-400 transition-colors"
          >
            <ExternalLink size={14} />
            View Live Page
          </a>
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1a1a1a] border border-gray-700 hover:border-red-400 text-xs font-semibold text-gray-300 hover:text-red-400 transition-colors disabled:opacity-60"
          >
            <RotateCcw size={14} className={resetting ? "animate-spin" : ""} />
            Reset Defaults
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 1. PAGE TITLE & FLOATING BUTTON */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
            <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
              <Gift size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                Page Title &amp; Floating Home Button
              </h2>
              <p className="text-xs text-gray-400">
                Main page heading and the floating gift widget shown on the Home page
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-300 mb-1.5">
                Page Title
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.pageTitle}
                onChange={(e) => updateField("pageTitle", e.target.value)}
                placeholder="Fuel • Share • Earn"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-1.5">
                Floating Button Label (Home Page)
              </label>
              <input
                type="text"
                maxLength={60}
                value={form.floatingButtonText}
                onChange={(e) => updateField("floatingButtonText", e.target.value)}
                placeholder="Fuel • Share • Earn"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 bg-[#1a1a1a] p-4 rounded-xl border border-gray-800">
            <div>
              <div className="text-sm font-medium text-white">
                Show Floating Gift Button on Home Page
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Toggle the yellow floating shortcut button on the bottom-left of the Home page
              </p>
            </div>
            <ToggleSwitch
              checked={form.floatingButtonEnabled}
              onChange={(val) => updateField("floatingButtonEnabled", val)}
              label="Toggle floating button on home page"
            />
          </div>
        </div>

        {/* 2. COUPON CHECKER BAR */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Ticket size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Coupon Code Checker Bar
                </h2>
                <p className="text-xs text-gray-400">
                  Allow customers to verify reward coupon codes and see applicable products
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={form.showCouponChecker}
              onChange={(val) => updateField("showCouponChecker", val)}
              label="Toggle coupon checker bar"
            />
          </div>

          {form.showCouponChecker && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-300 mb-1.5">
                  Input Placeholder Text
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={form.couponInputPlaceholder}
                  onChange={(e) =>
                    updateField("couponInputPlaceholder", e.target.value)
                  }
                  placeholder="Enter coupon code"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-300 mb-1.5">
                  Check Button Text
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={form.couponButtonText}
                  onChange={(e) => updateField("couponButtonText", e.target.value)}
                  placeholder="Check"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* 3. HERO HEADLINE & INTRO CARD */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
            <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
              <Sparkles size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                Headline &amp; Promo Intro
              </h2>
              <p className="text-xs text-gray-400">
                Main promotional headline and intro paragraph inside the promo card
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm text-gray-300 mb-1.5">
                Main Headline
              </label>
              <input
                type="text"
                maxLength={160}
                value={form.headline}
                onChange={(e) => updateField("headline", e.target.value)}
                placeholder="Unlock Your Performance Advantage"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-1.5">
                Intro Description
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={form.introText}
                onChange={(e) => updateField("introText", e.target.value)}
                placeholder="Show off your MPACT Peanut Butter moment..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none resize-y"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-1.5">
                Yellow Highlighted Phrase (Optional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.introHighlightText}
                onChange={(e) =>
                  updateField("introHighlightText", e.target.value)
                }
                placeholder="MPACT Peanut Butter"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#1a1a1a] border border-gray-700 text-white focus:border-yellow-400 focus:outline-none"
              />
              <p className="text-xs text-gray-500 mt-1">
                If this exact phrase appears in the Intro Description above, it will automatically be highlighted in yellow.
              </p>
            </div>
          </div>
        </div>

        {/* 4. REWARD STEPS */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Trophy size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Reward Steps ({form.steps.length}/6)
                </h2>
                <p className="text-xs text-gray-400">
                  Add, edit, reorder, or remove step cards. Mentioning any configured social handle in a description automatically links it.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={addStep}
              disabled={form.steps.length >= 6}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-400/15 border border-yellow-400/40 text-yellow-400 hover:bg-yellow-400 hover:text-black text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
            >
              <Plus size={15} />
              Add Step
            </button>
          </div>

          {form.steps.length === 0 ? (
            <div className="text-center py-8 text-sm text-gray-400 bg-[#1a1a1a] rounded-xl border border-dashed border-gray-700">
              No steps configured. Click &ldquo;Add Step&rdquo; to add one.
            </div>
          ) : (
            <div className="space-y-4">
              {form.steps.map((step, index) => (
                <div
                  key={index}
                  className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                      Step Card #{index + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveStep(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-35"
                        title="Move up"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveStep(index, 1)}
                        disabled={index === form.steps.length - 1}
                        className="p-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-35"
                        title="Move down"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeStep(index)}
                        className="p-1.5 rounded-lg bg-red-950/40 border border-red-900/60 text-red-400 hover:bg-red-900/50"
                        title="Remove step"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Step Title
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={step.stepLabel}
                      onChange={(e) =>
                        updateStep(index, "stepLabel", e.target.value)
                      }
                      placeholder="STEP 01 · SNAP & SHARE"
                      className="w-full px-3 py-2 rounded-lg bg-[#0f0f0f] border border-gray-700 text-sm text-white focus:border-yellow-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1.5">
                      Select Step Icon
                    </label>
                    <IconPickerGrid
                      options={STEP_ICON_OPTIONS}
                      value={step.icon}
                      onChange={(val) => updateStep(index, "icon", val)}
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Step Description
                    </label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={step.description}
                      onChange={(e) =>
                        updateStep(index, "description", e.target.value)
                      }
                      placeholder="Describe what customers should do in this step..."
                      className="w-full px-3 py-2 rounded-lg bg-[#0f0f0f] border border-gray-700 text-sm text-white focus:border-yellow-400 focus:outline-none resize-y"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. SOCIAL PROFILES & HASHTAGS */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Share2 size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Social Profiles &amp; Hashtags ({form.socialLinks.length}/10)
                </h2>
                <p className="text-xs text-gray-400">
                  Add multiple social buttons (Instagram, Facebook, YouTube, X, Twitter, WhatsApp, etc.) with custom icons and promotional hashtags
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ToggleSwitch
                checked={form.socialButtonEnabled}
                onChange={(val) => updateField("socialButtonEnabled", val)}
                label="Toggle social profile buttons"
              />
            </div>
          </div>

          {/* Multi-Social Profiles Manager */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-gray-200">
                Social Profile Buttons
              </span>
              <button
                type="button"
                onClick={addSocialLink}
                disabled={form.socialLinks.length >= 10}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-yellow-400/15 border border-yellow-400/40 text-yellow-400 hover:bg-yellow-400 hover:text-black text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Plus size={15} />
                Add Social Profile
              </button>
            </div>

            {form.socialLinks.length === 0 ? (
              <div className="text-center py-6 text-sm text-gray-400 bg-[#1a1a1a] rounded-xl border border-dashed border-gray-700">
                No social profiles added. Click &ldquo;Add Social Profile&rdquo; to add Instagram, Facebook, YouTube, X, Twitter, etc.
              </div>
            ) : (
              <div className="space-y-4">
                {form.socialLinks.map((social, index) => {
                  const meta = getSocialOptionMeta(social.icon);
                  const SelectedIcon = meta.Icon;
                  return (
                    <div
                      key={index}
                      className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-yellow-400/15 text-yellow-400 flex items-center justify-center">
                            <SelectedIcon size={14} />
                          </span>
                          <span className="text-xs font-bold uppercase tracking-wider text-yellow-400">
                            Social #{index + 1} · {meta.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveSocialLink(index, -1)}
                            disabled={index === 0}
                            className="p-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-35"
                            title="Move up"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSocialLink(index, 1)}
                            disabled={index === form.socialLinks.length - 1}
                            className="p-1.5 rounded-lg bg-[#0f0f0f] border border-gray-700 text-gray-300 hover:border-yellow-400 hover:text-yellow-400 disabled:opacity-35"
                            title="Move down"
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSocialLink(index)}
                            className="p-1.5 rounded-lg bg-red-950/40 border border-red-900/60 text-red-400 hover:bg-red-900/50"
                            title="Remove social profile"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs text-gray-400 mb-1.5">
                          Select Platform Icon
                        </label>
                        <IconPickerGrid
                          options={SOCIAL_ICON_OPTIONS}
                          value={social.icon}
                          onChange={(val) =>
                            updateSocialLink(index, "icon", val)
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-400 mb-1">
                            Handle / Button Label
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={social.handle}
                            onChange={(e) =>
                              updateSocialLink(index, "handle", e.target.value)
                            }
                            placeholder={meta.placeholder}
                            className="w-full px-3 py-2 rounded-lg bg-[#0f0f0f] border border-gray-700 text-sm text-white focus:border-yellow-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-gray-400 mb-1">
                            Profile URL
                          </label>
                          <input
                            type="url"
                            maxLength={500}
                            value={social.url}
                            onChange={(e) =>
                              updateSocialLink(index, "url", e.target.value)
                            }
                            placeholder={meta.urlPlaceholder}
                            className="w-full px-3 py-2 rounded-lg bg-[#0f0f0f] border border-gray-700 text-sm text-white focus:border-yellow-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Hashtags */}
          <div className="space-y-3 pt-4 border-t border-gray-800">
            <label className="block text-sm text-gray-300">
              Hashtag Badges ({form.hashtags.length}/12)
            </label>

            <div className="flex flex-wrap gap-2">
              {form.hashtags.map((tag, index) => (
                <span
                  key={`${tag}-${index}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/35 text-yellow-300 text-xs font-semibold"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() => removeHashtag(index)}
                    className="text-yellow-300/70 hover:text-red-400 transition-colors"
                    aria-label={`Remove ${tag}`}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
              {form.hashtags.length === 0 && (
                <span className="text-xs text-gray-500">No hashtags added</span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={newHashtag}
                onChange={(e) => setNewHashtag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addHashtag();
                  }
                }}
                placeholder="Add hashtag (e.g. #MPACTFIT)"
                className="flex-1 px-3.5 py-2 rounded-xl bg-[#1a1a1a] border border-gray-700 text-sm text-white focus:border-yellow-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={addHashtag}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1a1a1a] border border-yellow-400/50 text-yellow-400 hover:bg-yellow-400 hover:text-black text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus size={15} />
                Add
              </button>
            </div>
          </div>
        </div>

        {/* SAVE BUTTON */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-yellow-400 text-black font-bold hover:bg-yellow-300 transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <RefreshCw size={18} className="animate-spin" />
            ) : (
              <Save size={18} />
            )}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminFuelEarnShare;
