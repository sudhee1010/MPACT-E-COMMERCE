import {
  Camera,
  Gift,
  Sparkles,
  Trophy,
  Share2,
  Heart,
  Tag,
} from "lucide-react";
import {
  FaInstagram,
  FaFacebookF,
  FaYoutube,
  FaXTwitter,
  FaTwitter,
  FaWhatsapp,
  FaLinkedinIn,
  FaTiktok,
  FaThreads,
  FaSnapchat,
  FaTelegram,
  FaPinterestP,
  FaRedditAlien,
  FaDiscord,
  FaGlobe,
} from "react-icons/fa6";

export const SOCIAL_ICON_OPTIONS = [
  { value: "instagram", label: "Instagram", Icon: FaInstagram, placeholder: "@MPACT.IN", urlPlaceholder: "https://www.instagram.com/mpact.in" },
  { value: "facebook", label: "Facebook", Icon: FaFacebookF, placeholder: "MPACT Official", urlPlaceholder: "https://www.facebook.com/yourpage" },
  { value: "youtube", label: "YouTube", Icon: FaYoutube, placeholder: "MPACT YouTube", urlPlaceholder: "https://www.youtube.com/@yourchannel" },
  { value: "x", label: "X", Icon: FaXTwitter, placeholder: "@MPACT", urlPlaceholder: "https://x.com/yourhandle" },
  { value: "twitter", label: "Twitter", Icon: FaTwitter, placeholder: "@MPACT", urlPlaceholder: "https://twitter.com/yourhandle" },
  { value: "whatsapp", label: "WhatsApp", Icon: FaWhatsapp, placeholder: "MPACT WhatsApp", urlPlaceholder: "https://wa.me/919999999999" },
  { value: "linkedin", label: "LinkedIn", Icon: FaLinkedinIn, placeholder: "MPACT LinkedIn", urlPlaceholder: "https://www.linkedin.com/company/yourcompany" },
  { value: "tiktok", label: "TikTok", Icon: FaTiktok, placeholder: "@MPACT", urlPlaceholder: "https://www.tiktok.com/@yourhandle" },
  { value: "threads", label: "Threads", Icon: FaThreads, placeholder: "@MPACT.IN", urlPlaceholder: "https://www.threads.net/@yourhandle" },
  { value: "snapchat", label: "Snapchat", Icon: FaSnapchat, placeholder: "@MPACT", urlPlaceholder: "https://www.snapchat.com/add/yourhandle" },
  { value: "telegram", label: "Telegram", Icon: FaTelegram, placeholder: "MPACT Community", urlPlaceholder: "https://t.me/yourchannel" },
  { value: "pinterest", label: "Pinterest", Icon: FaPinterestP, placeholder: "MPACT Pinterest", urlPlaceholder: "https://www.pinterest.com/yourprofile" },
  { value: "reddit", label: "Reddit", Icon: FaRedditAlien, placeholder: "r/MPACT", urlPlaceholder: "https://www.reddit.com/r/yourcommunity" },
  { value: "discord", label: "Discord", Icon: FaDiscord, placeholder: "MPACT Discord", urlPlaceholder: "https://discord.gg/yourinvite" },
  { value: "website", label: "Website", Icon: FaGlobe, placeholder: "mpact.fit", urlPlaceholder: "https://www.mpact.fit" },
];

export const STEP_ICON_OPTIONS = [
  { value: "camera", label: "Camera", Icon: Camera },
  { value: "instagram", label: "Instagram", Icon: FaInstagram },
  { value: "gift", label: "Gift", Icon: Gift },
  { value: "sparkles", label: "Sparkles", Icon: Sparkles },
  { value: "trophy", label: "Trophy", Icon: Trophy },
  { value: "share", label: "Share", Icon: Share2 },
  { value: "heart", label: "Heart", Icon: Heart },
  { value: "tag", label: "Tag", Icon: Tag },
  { value: "facebook", label: "Facebook", Icon: FaFacebookF },
  { value: "youtube", label: "YouTube", Icon: FaYoutube },
  { value: "x", label: "X", Icon: FaXTwitter },
  { value: "twitter", label: "Twitter", Icon: FaTwitter },
  { value: "whatsapp", label: "WhatsApp", Icon: FaWhatsapp },
  { value: "tiktok", label: "TikTok", Icon: FaTiktok },
  { value: "threads", label: "Threads", Icon: FaThreads },
  { value: "website", label: "Website", Icon: FaGlobe },
];

const SOCIAL_ICON_MAP = Object.fromEntries(
  SOCIAL_ICON_OPTIONS.map((item) => [item.value, item.Icon])
);

const STEP_ICON_MAP = Object.fromEntries(
  STEP_ICON_OPTIONS.map((item) => [item.value, item.Icon])
);

export const getSocialIconComponent = (iconKey) =>
  SOCIAL_ICON_MAP[iconKey] || FaInstagram;

export const getStepIconComponent = (iconKey) =>
  STEP_ICON_MAP[iconKey] || Gift;

export const getSocialOptionMeta = (iconKey) =>
  SOCIAL_ICON_OPTIONS.find((item) => item.value === iconKey) ||
  SOCIAL_ICON_OPTIONS[0];
