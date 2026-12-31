import React, { useEffect, useState } from "react";
import { Truck, Banknote, Save, RefreshCw, Package, Copy, CheckCircle2, AlertTriangle } from "lucide-react";
import api from "../api/axios";
import toast from "react-hot-toast";
import { getAdminShiprocketStatus } from "../api/shiprocketApi";

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-yellow-400/60 ${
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

export function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [shippingChargeEnabled, setShippingChargeEnabled] = useState(true);
  const [shippingCharge, setShippingCharge] = useState("40");
  const [codEnabled, setCodEnabled] = useState(true);
  const [codFeeType, setCodFeeType] = useState("fixed");
  const [codCharge, setCodCharge] = useState("0");
  const [codPercentageFee, setCodPercentageFee] = useState("0");
  const [maxCodPercentage, setMaxCodPercentage] = useState(50);
  const [useDynamicShiprocketRates, setUseDynamicShiprocketRates] = useState(true);
  const [pickupLocation, setPickupLocation] = useState("");
  const [pickupPincode, setPickupPincode] = useState("");
  const [defaultPackageWeight, setDefaultPackageWeight] = useState("0.5");
  const [defaultPackageLength, setDefaultPackageLength] = useState("15");
  const [defaultPackageBreadth, setDefaultPackageBreadth] = useState("15");
  const [defaultPackageHeight, setDefaultPackageHeight] = useState("10");

  const [srStatus, setSrStatus] = useState(null);
  const [srStatusLoading, setSrStatusLoading] = useState(false);

  const fetchShiprocketStatus = async () => {
    try {
      setSrStatusLoading(true);
      const { data } = await getAdminShiprocketStatus();
      setSrStatus(data);
    } catch (err) {
      console.error("Failed to fetch Shiprocket status:", err);
    } finally {
      setSrStatusLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/api/store-settings");
      setShippingChargeEnabled(Boolean(data.shippingChargeEnabled));
      setShippingCharge(String(data.shippingCharge ?? 40));
      setCodEnabled(Boolean(data.codEnabled));
      setCodFeeType(data.codFeeType === "percentage" ? "percentage" : "fixed");
      setCodCharge(String(data.codCharge ?? data.codFixedFee ?? 0));
      setCodPercentageFee(String(data.codPercentageFee ?? 0));
      if (data.maxCodPercentage) setMaxCodPercentage(Number(data.maxCodPercentage));
      setUseDynamicShiprocketRates(data.useDynamicShiprocketRates !== false);
      setPickupLocation(data.pickupLocation || "");
      setPickupPincode(data.pickupPincode || "");
      setDefaultPackageWeight(String(data.defaultPackageWeight ?? 0.5));
      setDefaultPackageLength(String(data.defaultPackageLength ?? 15));
      setDefaultPackageBreadth(String(data.defaultPackageBreadth ?? 15));
      setDefaultPackageHeight(String(data.defaultPackageHeight ?? 10));
    } catch (error) {
      console.error("Failed to load store settings:", error);
      toast.error("Failed to load shipping & COD settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    fetchShiprocketStatus();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();

    const parsedShipping = shippingCharge === "" ? 0 : Number(shippingCharge);
    const parsedCod = codCharge === "" ? 0 : Number(codCharge);
    const parsedCodPct = codPercentageFee === "" ? 0 : Number(codPercentageFee);

    if (!Number.isFinite(parsedShipping) || parsedShipping < 0) {
      toast.error("Please enter a valid shipping charge amount (0 or more)");
      return;
    }

    if (!Number.isFinite(parsedCod) || parsedCod < 0) {
      toast.error("Please enter a valid fixed COD fee amount (0 or more)");
      return;
    }

    if (!Number.isFinite(parsedCodPct) || parsedCodPct < 0 || parsedCodPct > maxCodPercentage) {
      toast.error(`Percentage COD fee must be between 0% and ${maxCodPercentage}%`);
      return;
    }

    const cleanPin = pickupPincode.trim();
    if (cleanPin && !/^\d{6}$/.test(cleanPin)) {
      toast.error("Pickup pincode must be a valid 6-digit Indian pincode");
      return;
    }

    const parsedWeight = Number(defaultPackageWeight || 0.5);
    const parsedLength = Number(defaultPackageLength || 15);
    const parsedBreadth = Number(defaultPackageBreadth || 15);
    const parsedHeight = Number(defaultPackageHeight || 10);

    if (!Number.isFinite(parsedWeight) || parsedWeight < 0.05) {
      toast.error("Default package weight must be at least 0.05 kg");
      return;
    }

    try {
      setSaving(true);
      const { data } = await api.put("/api/store-settings", {
        shippingChargeEnabled,
        shippingCharge: parsedShipping,
        codEnabled,
        codFeeType,
        codCharge: parsedCod,
        codFixedFee: parsedCod,
        codPercentageFee: parsedCodPct,
        useDynamicShiprocketRates,
        pickupLocation: pickupLocation.trim(),
        pickupPincode: cleanPin,
        defaultPackageWeight: parsedWeight,
        defaultPackageLength: parsedLength,
        defaultPackageBreadth: parsedBreadth,
        defaultPackageHeight: parsedHeight,
      });

      const updated = data.settings;
      if (updated) {
        setShippingChargeEnabled(Boolean(updated.shippingChargeEnabled));
        setShippingCharge(String(updated.shippingCharge ?? 0));
        setCodEnabled(Boolean(updated.codEnabled));
        setCodFeeType(updated.codFeeType === "percentage" ? "percentage" : "fixed");
        setCodCharge(String(updated.codCharge ?? updated.codFixedFee ?? 0));
        setCodPercentageFee(String(updated.codPercentageFee ?? 0));
        if (updated.maxCodPercentage) setMaxCodPercentage(Number(updated.maxCodPercentage));
        setUseDynamicShiprocketRates(updated.useDynamicShiprocketRates !== false);
        setPickupLocation(updated.pickupLocation || "");
        setPickupPincode(updated.pickupPincode || "");
        setDefaultPackageWeight(String(updated.defaultPackageWeight ?? 0.5));
        setDefaultPackageLength(String(updated.defaultPackageLength ?? 15));
        setDefaultPackageBreadth(String(updated.defaultPackageBreadth ?? 15));
        setDefaultPackageHeight(String(updated.defaultPackageHeight ?? 10));
      }

      toast.success("Shipping, COD & Shiprocket settings saved successfully!");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save shipping & COD settings"
      );
    } finally {
      setSaving(false);
    }
  };

  const previewShipping = shippingChargeEnabled
    ? Math.max(Number(shippingCharge) || 0, 0)
    : 0;
  const previewCodFixed = codEnabled ? Math.max(Number(codCharge) || 0, 0) : 0;
  const previewCodPct = codEnabled
    ? Math.min(Math.max(Number(codPercentageFee) || 0, 0), maxCodPercentage)
    : 0;

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6 text-gray-300 flex items-center gap-3">
        <RefreshCw size={20} className="animate-spin text-yellow-400" />
        <span>Loading shipping &amp; COD settings...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-white">
      <div>
        <h1 className="text-2xl font-bold text-yellow-400">
          Shipping &amp; Cash on Delivery Settings
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Configure shipping charges and Cash on Delivery (COD) availability and
          fee. Changes apply immediately on the customer checkout page.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* SHIPPING CHARGE CARD */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Truck size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Shipping Charge
                </h2>
                <p className="text-xs text-gray-400">
                  Turn shipping fee ON or OFF and set the charge amount
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  shippingChargeEnabled
                    ? "bg-green-900/60 text-green-400"
                    : "bg-gray-800 text-gray-400"
                }`}
              >
                {shippingChargeEnabled ? "ON" : "OFF (Free Shipping)"}
              </span>
              <ToggleSwitch
                checked={shippingChargeEnabled}
                onChange={setShippingChargeEnabled}
                label="Toggle shipping charge"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="shippingCharge"
              className="block text-sm font-medium text-gray-200"
            >
              Shipping Charge Amount (₹)
            </label>
            <div className="relative max-w-xs">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-yellow-400 font-semibold">
                ₹
              </span>
              <input
                id="shippingCharge"
                type="number"
                min="0"
                step="any"
                value={shippingCharge}
                onChange={(e) => setShippingCharge(e.target.value)}
                disabled={!shippingChargeEnabled}
                placeholder="Enter shipping charge"
                className={`w-full bg-[#1a1a1a] border rounded-xl pl-9 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none transition-colors ${
                  shippingChargeEnabled
                    ? "border-gray-700 focus:border-yellow-400"
                    : "border-gray-800 opacity-50 cursor-not-allowed"
                }`}
              />
            </div>
            <p className="text-xs text-gray-400">
              {shippingChargeEnabled
                ? `Customers will be charged ₹${previewShipping} for shipping at checkout.`
                : "Shipping charge is currently OFF. Customers will get FREE shipping (₹0) at checkout."}
            </p>
          </div>
        </div>

        {/* COD CARD */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Banknote size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Cash on Delivery (COD)
                </h2>
                <p className="text-xs text-gray-400">
                  Enable or disable COD at checkout and set an optional COD fee
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  codEnabled
                    ? "bg-green-900/60 text-green-400"
                    : "bg-red-900/50 text-red-400"
                }`}
              >
                {codEnabled ? "ON" : "OFF"}
              </span>
              <ToggleSwitch
                checked={codEnabled}
                onChange={setCodEnabled}
                label="Toggle Cash on Delivery"
              />
            </div>
          </div>

          {/* COD FEE TYPE SELECTOR */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-200">
              COD Fee Calculation Type
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
              <button
                type="button"
                disabled={!codEnabled}
                onClick={() => setCodFeeType("fixed")}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  codFeeType === "fixed"
                    ? "bg-yellow-400/15 border-yellow-400 text-white"
                    : "bg-[#1a1a1a] border-gray-800 text-gray-400 hover:border-gray-600"
                } ${!codEnabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <div className="font-semibold text-sm flex items-center justify-between">
                  <span>Fixed Amount (₹)</span>
                  {codFeeType === "fixed" && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-400 text-black font-bold">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Charge a flat additional COD fee in INR paid upfront via Razorpay
                </p>
              </button>

              <button
                type="button"
                disabled={!codEnabled}
                onClick={() => setCodFeeType("percentage")}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  codFeeType === "percentage"
                    ? "bg-yellow-400/15 border-yellow-400 text-white"
                    : "bg-[#1a1a1a] border-gray-800 text-gray-400 hover:border-gray-600"
                } ${!codEnabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <div className="font-semibold text-sm flex items-center justify-between">
                  <span>Percentage (%)</span>
                  {codFeeType === "percentage" && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-400 text-black font-bold">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Percentage of discounted product subtotal (excl. shipping &amp; taxes)
                </p>
              </button>
            </div>
          </div>

          {/* FIXED & PERCENTAGE INPUTS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
            <div className="space-y-2">
              <label
                htmlFor="codCharge"
                className="block text-sm font-medium text-gray-200"
              >
                Fixed COD Fee (₹) {codFeeType === "fixed" && <span className="text-yellow-400 text-xs">(Applied)</span>}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-yellow-400 font-semibold">
                  ₹
                </span>
                <input
                  id="codCharge"
                  type="number"
                  min="0"
                  step="any"
                  value={codCharge}
                  onChange={(e) => setCodCharge(e.target.value)}
                  disabled={!codEnabled || codFeeType !== "fixed"}
                  placeholder="Enter fixed COD fee"
                  className={`w-full bg-[#1a1a1a] border rounded-xl pl-9 pr-4 py-3 text-white placeholder-gray-500 focus:outline-none transition-colors ${
                    codEnabled && codFeeType === "fixed"
                      ? "border-yellow-400/60 focus:border-yellow-400"
                      : "border-gray-800 opacity-50 cursor-not-allowed"
                  }`}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="codPercentageFee"
                className="block text-sm font-medium text-gray-200"
              >
                Percentage COD Fee (%) {codFeeType === "percentage" && <span className="text-yellow-400 text-xs">(Applied)</span>}
              </label>
              <div className="relative">
                <input
                  id="codPercentageFee"
                  type="number"
                  min="0"
                  max={maxCodPercentage}
                  step="0.1"
                  value={codPercentageFee}
                  onChange={(e) => setCodPercentageFee(e.target.value)}
                  disabled={!codEnabled || codFeeType !== "percentage"}
                  placeholder={`0 - ${maxCodPercentage}`}
                  className={`w-full bg-[#1a1a1a] border rounded-xl pl-4 pr-9 py-3 text-white placeholder-gray-500 focus:outline-none transition-colors ${
                    codEnabled && codFeeType === "percentage"
                      ? "border-yellow-400/60 focus:border-yellow-400"
                      : "border-gray-800 opacity-50 cursor-not-allowed"
                  }`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-yellow-400 font-semibold">
                  %
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-400">
            {!codEnabled
              ? "Cash on Delivery is OFF. The COD option will be hidden from checkout."
              : codFeeType === "percentage"
              ? previewCodPct > 0
                ? `Percentage mode active: ${previewCodPct}% of product subtotal after discounts (max ${maxCodPercentage}%). Paid upfront via Razorpay as an additional COD fee; remaining order amount is collected at delivery.`
                : "Percentage mode active at 0% (no upfront COD fee required)."
              : previewCodFixed > 0
              ? `Fixed mode active: ₹${previewCodFixed} additional COD fee paid upfront via Razorpay; full remaining product + shipping + tax balance is collected at delivery.`
              : "Fixed mode active at ₹0 (no upfront COD fee required)."}
          </p>
        </div>

        {/* SHIPROCKET DELIVERY PLATFORM CARD */}
        <div className="bg-[#0f0f0f] border border-gray-800 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-yellow-400/10 text-yellow-400">
                <Package size={22} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Shiprocket Delivery Integration
                </h2>
                <p className="text-xs text-gray-400">
                  Live checkout courier rates, auto-order creation, AWB/labels, and webhook tracking
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {srStatus?.connected ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-green-900/60 text-green-400">
                  <CheckCircle2 size={14} /> Connected
                </span>
              ) : srStatus?.configured ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-red-900/60 text-red-400">
                  <AlertTriangle size={14} /> Auth Error
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full bg-yellow-900/50 text-yellow-300">
                  <AlertTriangle size={14} /> Credentials Needed in .env
                </span>
              )}
              <button
                type="button"
                onClick={fetchShiprocketStatus}
                disabled={srStatusLoading}
                className="p-2 rounded-lg bg-[#1a1a1a] border border-gray-700 hover:border-yellow-400 text-gray-300 hover:text-yellow-400 transition-colors"
                title="Refresh Shiprocket status"
              >
                <RefreshCw size={15} className={srStatusLoading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {srStatus?.connectionError && (
            <div className="p-3 rounded-xl bg-red-900/20 border border-red-800 text-xs text-red-300">
              Connection error: {srStatus.connectionError}
            </div>
          )}

          {/* Dynamic Rates Toggle */}
          <div className="flex items-center justify-between gap-4 bg-[#1a1a1a] p-4 rounded-xl border border-gray-800">
            <div>
              <div className="text-sm font-medium text-white">
                Dynamic Live Shiprocket Rates at Checkout
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                When ON, customers see live Shiprocket courier options &amp; rates by pincode (falls back to flat shipping charge if unavailable).
              </p>
            </div>
            <ToggleSwitch
              checked={useDynamicShiprocketRates}
              onChange={setUseDynamicShiprocketRates}
              label="Toggle dynamic Shiprocket checkout rates"
            />
          </div>

          {/* Pickup Location Picker (if connected) */}
          {srStatus?.locations?.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-yellow-400 uppercase tracking-wider">
                Detected Shiprocket Pickup Locations (Click to Apply)
              </div>
              <div className="flex flex-wrap gap-2">
                {srStatus.locations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setPickupLocation(loc.pickupLocation || "");
                      setPickupPincode(String(loc.pincode || ""));
                      toast.success(`Selected pickup location: ${loc.pickupLocation}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#1a1a1a] border border-gray-700 hover:border-yellow-400 text-xs text-gray-200 transition-colors"
                  >
                    <strong>{loc.pickupLocation}</strong> · {loc.city} ({loc.pincode})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pickup Location & Pincode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pickupLocation" className="block text-sm font-medium text-gray-200">
                Shiprocket Pickup Location Name
              </label>
              <input
                id="pickupLocation"
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                placeholder="e.g. Primary (matches Shiprocket dashboard)"
                className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pickupPincode" className="block text-sm font-medium text-gray-200">
                Warehouse Pickup Pincode
              </label>
              <input
                id="pickupPincode"
                type="text"
                maxLength={6}
                value={pickupPincode}
                onChange={(e) => setPickupPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6-digit origin pincode"
                className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none text-sm"
              />
            </div>
          </div>

          {/* Default Package Weight & Dimensions */}
          <div>
            <div className="text-sm font-medium text-gray-200 mb-2">
              Default Package Weight &amp; Dimensions (used when product values are unset)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.05"
                  value={defaultPackageWeight}
                  onChange={(e) => setDefaultPackageWeight(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-white text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Length (cm)</label>
                <input
                  type="number"
                  min="1"
                  value={defaultPackageLength}
                  onChange={(e) => setDefaultPackageLength(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-white text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Breadth (cm)</label>
                <input
                  type="number"
                  min="1"
                  value={defaultPackageBreadth}
                  onChange={(e) => setDefaultPackageBreadth(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-white text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Height (cm)</label>
                <input
                  type="number"
                  min="1"
                  value={defaultPackageHeight}
                  onChange={(e) => setDefaultPackageHeight(e.target.value)}
                  className="w-full bg-[#1a1a1a] border border-gray-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-white text-sm focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Webhook Setup Box */}
          <div className="bg-[#1a1a1a] border border-gray-800 rounded-xl p-4 space-y-2">
            <div className="text-xs font-semibold text-yellow-400 uppercase tracking-wider">
              Webhook Endpoint (Auto-Sync Delivery Statuses)
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-black/50 px-3 py-2 rounded-lg text-xs text-gray-200 overflow-x-auto">
                {`${(api.defaults.baseURL || window.location.origin).replace(/\/$/, "")}/api/delivery/tracking-webhook`}
              </code>
              <button
                type="button"
                onClick={() => {
                  const url = `${(api.defaults.baseURL || window.location.origin).replace(/\/$/, "")}/api/delivery/tracking-webhook`;
                  navigator.clipboard.writeText(url);
                  toast.success("Webhook URL copied!");
                }}
                className="px-3 py-2 rounded-lg bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/40 text-yellow-300 text-xs font-semibold flex items-center gap-1"
              >
                <Copy size={13} /> Copy
              </button>
            </div>
            <p className="text-xs text-gray-400">
              Add this URL in Shiprocket → Settings → API → Webhooks. If you set{" "}
              <code className="text-gray-200">SHIPROCKET_WEBHOOK_SECRET</code> in{" "}
              <code className="text-gray-200">backend/.env</code>, pass the same token in the{" "}
              <code className="text-gray-200">x-api-key</code> header.
            </p>
          </div>
        </div>

        {/* LIVE CHECKOUT PREVIEW */}
        <div className="bg-[#0f0f0f] border border-yellow-400/30 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-yellow-400 uppercase tracking-wider mb-3">
            Checkout Preview
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="bg-[#1a1a1a] rounded-xl p-4 border border-gray-800 flex items-center justify-between">
              <span className="text-gray-400">Shipping Charge</span>
              <span className="font-semibold text-white">
                {shippingChargeEnabled && previewShipping > 0
                  ? `₹${previewShipping}`
                  : "FREE (₹0)"}
              </span>
            </div>
            <div className="bg-[#1a1a1a] rounded-xl p-4 border border-gray-800 flex items-center justify-between">
              <span className="text-gray-400">Cash on Delivery</span>
              <span className="font-semibold text-white">
                {codEnabled
                  ? codFeeType === "percentage"
                    ? previewCodPct > 0
                      ? `Enabled (+${previewCodPct}% upfront)`
                      : "Enabled (0%)"
                    : previewCodFixed > 0
                    ? `Enabled (+₹${previewCodFixed} upfront)`
                    : "Enabled (₹0)"
                  : "Disabled"}
              </span>
            </div>
          </div>
        </div>

        {/* SAVE BUTTON */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-yellow-400 hover:bg-yellow-500 disabled:opacity-60 text-black font-bold px-8 py-3 rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Save size={18} />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
