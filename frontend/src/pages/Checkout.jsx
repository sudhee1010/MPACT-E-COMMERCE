import React, { useState, useEffect } from "react";
import {
  Home,
  Briefcase,
  MapPin,
  User,
  Truck,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import { checkPincodeServiceability } from "../api/shiprocketApi";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

const EMPTY_FORM = {
  name: "",
  phone: "",
  email: "",
  address1: "",
  address2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
};

const Checkout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useAuth();
  const { mergeGuestCart } = useCart();

  const isDirectBuy = location.state?.directBuy;
  const directProduct = location.state?.product;

  const [addressType, setAddressType] = useState("Home");
  const [loading, setLoading] = useState(false);

  // Saved addresses (authenticated users)
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [setAsDefault, setSetAsDefault] = useState(true);

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  // Guest WhatsApp OTP verification state (ONLY used when !user)
  const [guestOtpStep, setGuestOtpStep] = useState("idle"); // "idle" | "otp_sent"
  const [guestOtp, setGuestOtp] = useState("");
  const [guestOtpMode, setGuestOtpMode] = useState("with_address"); // "with_address" | "phone_first"
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpError, setOtpError] = useState("");

  // Shiprocket pincode serviceability
  const [serviceability, setServiceability] = useState(null);
  const [checkingPincode, setCheckingPincode] = useState(false);

  const formatLocal10Phone = (raw) => {
    let digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    return digits.slice(0, 10);
  };

  // Resend timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  /* ================= FETCH SAVED ADDRESSES WHEN AUTHENTICATED ================= */
  const fetchSavedAddresses = async () => {
    try {
      setAddressesLoading(true);
      const { data } = await api.get("/api/address");
      const list = Array.isArray(data?.addresses) ? data.addresses : [];
      setSavedAddresses(list);

      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.isDefault) || list[0];
        setSelectedAddressId((curr) =>
          curr && list.some((a) => a._id === curr) ? curr : defaultAddr._id
        );
        setShowAddressForm(false);
      } else {
        setSelectedAddressId(null);
        setShowAddressForm(true);
      }
    } catch {
      setSavedAddresses([]);
      setShowAddressForm(true);
    } finally {
      setAddressesLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      setGuestOtpStep("idle");
      setGuestOtp("");
      setOtpError("");
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || "",
        phone: prev.phone || formatLocal10Phone(user.phone),
        email: prev.email || user.email || "",
      }));
      fetchSavedAddresses();
    } else {
      setSavedAddresses([]);
      setSelectedAddressId(null);
      setShowAddressForm(true);
    }
  }, [user?._id]);

  // Active pincode for live Shiprocket serviceability check
  const selectedAddressObj = savedAddresses.find((a) => a._id === selectedAddressId) || null;
  const activePincode =
    user && !showAddressForm && selectedAddressObj
      ? selectedAddressObj.pincode
      : form.pincode;

  useEffect(() => {
    const cleanPin = String(activePincode || "").trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setServiceability(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setCheckingPincode(true);
        const { data } = await checkPincodeServiceability({ pincode: cleanPin });
        if (!cancelled) setServiceability(data);
      } catch {
        if (!cancelled) setServiceability(null);
      } finally {
        if (!cancelled) setCheckingPincode(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activePincode]);

  /* ================= FORM HANDLING ================= */
  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "phone") {
      setForm((prev) => ({ ...prev, phone: formatLocal10Phone(value) }));
      setOtpError("");
      return;
    }
    if (name === "pincode") {
      setForm((prev) => ({ ...prev, pincode: value.replace(/\D/g, "").slice(0, 6) }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validateAddressForm = () => {
    const newErrors = {};
    if (!form.name.trim()) newErrors.name = "Full name is required";
    if (!/^\d{10}$/.test(form.phone))
      newErrors.phone = "Enter a valid 10-digit WhatsApp mobile number";
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim()))
      newErrors.email = "Enter a valid email address";
    if (!form.address1.trim()) newErrors.address1 = "Address Line 1 is required";
    if (!form.city.trim()) newErrors.city = "City is required";
    if (!form.state.trim()) newErrors.state = "State is required";
    if (!/^\d{6}$/.test(form.pincode))
      newErrors.pincode = "Enter a valid 6-digit PIN code";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const buildAddressPayload = () => ({
    addressType,
    fullName: form.name.trim(),
    phoneNumber: form.phone.trim(),
    email: form.email.trim(),
    addressLine1: form.address1.trim(),
    addressLine2: form.address2.trim(),
    landmark: form.landmark.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    pincode: form.pincode.trim(),
    country: form.country.trim() || "India",
    isDefault: setAsDefault,
  });

  const navigateToPayWithAddress = (addrObj) => {
    navigate("/pay", {
      state: {
        shippingAddress: {
          address: addrObj.addressLine1 || addrObj.address,
          address2: addrObj.addressLine2 || addrObj.address2 || "",
          landmark: addrObj.landmark || "",
          city: addrObj.city,
          pincode: addrObj.pincode,
          phone: addrObj.phoneNumber || addrObj.phone,
          state: addrObj.state,
          country: addrObj.country || "India",
          name: addrObj.fullName || addrObj.name,
          email: addrObj.email || user?.email || "",
        },
        directBuy: isDirectBuy,
        product: directProduct,
      },
    });
  };

  /* ================= GUEST WHATSAPP OTP FLOW ================= */
  const handleGuestSendOtp = async (mode = "with_address") => {
    if (otpSubmitting) return;
    setOtpError("");

    if (mode === "with_address") {
      if (!validateAddressForm()) return;
      if (serviceability && serviceability.serviceable === false) {
        toast.error(
          `Delivery is not available to PIN code ${form.pincode}. Please use a different address.`
        );
        return;
      }
    } else {
      if (!/^\d{10}$/.test(form.phone)) {
        setErrors((prev) => ({
          ...prev,
          phone: "Enter a valid 10-digit WhatsApp mobile number",
        }));
        return;
      }
    }

    try {
      setOtpSubmitting(true);
      setGuestOtpMode(mode);
      const { data } = await api.post("/api/auth/whatsapp/request-otp", {
        phone: form.phone,
      });
      setGuestOtpStep("otp_sent");
      setGuestOtp("");
      setResendCooldown(data.resendCooldownSeconds ?? 30);
      toast.success("WhatsApp OTP sent to your mobile number");
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to send WhatsApp OTP";
      setOtpError(msg);
      if (err.response?.data?.retryAfterSeconds) {
        setResendCooldown(err.response.data.retryAfterSeconds);
      }
      toast.error(msg);
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleGuestVerifyOtp = async () => {
    if (otpSubmitting) return;
    if (!/^\d{6}$/.test(guestOtp.trim())) {
      setOtpError("Please enter the 6-digit OTP sent to your WhatsApp.");
      return;
    }

    try {
      setOtpSubmitting(true);
      setOtpError("");

      const { data } = await api.post("/api/auth/whatsapp/verify-otp", {
        phone: form.phone,
        otp: guestOtp.trim(),
        name: form.name.trim() || undefined,
        email: form.email.trim() || undefined,
      });

      // 1. Authenticate session in AuthContext
      login(data.user, data.token);

      // 2. Safely merge guest cart into authenticated customer's cart
      await mergeGuestCart();

      toast.success(
        data.isNewCustomer
          ? "WhatsApp verified & MPACT account created!"
          : "Welcome back! WhatsApp verified."
      );

      // 3. If customer entered full delivery address, save it & proceed directly to /pay
      if (guestOtpMode === "with_address" && validateAddressForm()) {
        const addressPayload = buildAddressPayload();
        const savedRes = await api.post("/api/address", addressPayload);
        const savedAddr = savedRes.data?.address || addressPayload;
        navigateToPayWithAddress(savedAddr);
        return;
      }

      // 4. Otherwise (phone-first verification), load their saved addresses right here
      setGuestOtpStep("idle");
      await fetchSavedAddresses();
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid or expired OTP";
      setOtpError(msg);
      toast.error(msg);
    } finally {
      setOtpSubmitting(false);
    }
  };

  /* ================= AUTHENTICATED ADDRESS ACTIONS ================= */
  const handleSaveAuthenticatedAddress = async () => {
    if (!validateAddressForm()) return;
    if (serviceability && serviceability.serviceable === false) {
      toast.error(
        `Delivery is not available to PIN code ${form.pincode}. Please use a different address.`
      );
      return;
    }

    try {
      setLoading(true);
      const payload = buildAddressPayload();
      let savedAddr;
      if (editingAddressId) {
        const { data } = await api.put(`/api/address/${editingAddressId}`, payload);
        savedAddr = data.address;
        setSavedAddresses(data.addresses || []);
        toast.success("Address updated");
      } else {
        const { data } = await api.post("/api/address", payload);
        savedAddr = data.address;
        setSavedAddresses(data.addresses || []);
        toast.success("Address saved");
      }

      if (savedAddr?._id) {
        setSelectedAddressId(savedAddr._id);
      }
      setEditingAddressId(null);
      setShowAddressForm(false);

      // If this was their first address, go straight to payment
      if (savedAddresses.length === 0 && savedAddr) {
        navigateToPayWithAddress(savedAddr);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save address");
    } finally {
      setLoading(false);
    }
  };

  const handleEditAddress = (addr) => {
    setEditingAddressId(addr._id);
    setAddressType(addr.addressType || "Home");
    setSetAsDefault(Boolean(addr.isDefault));
    setForm({
      name: addr.fullName || "",
      phone: formatLocal10Phone(addr.phoneNumber),
      email: addr.email || "",
      address1: addr.addressLine1 || "",
      address2: addr.addressLine2 || "",
      landmark: addr.landmark || "",
      city: addr.city || "",
      state: addr.state || "",
      pincode: addr.pincode || "",
      country: addr.country || "India",
    });
    setErrors({});
    setShowAddressForm(true);
  };

  const handleDeleteAddress = async (addrId) => {
    try {
      const { data } = await api.delete(`/api/address/${addrId}`);
      const list = data.addresses || [];
      setSavedAddresses(list);
      if (selectedAddressId === addrId) {
        setSelectedAddressId(list[0]?._id || null);
      }
      if (list.length === 0) setShowAddressForm(true);
      toast.success("Address deleted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete address");
    }
  };

  const handleSetDefaultAddress = async (addrId) => {
    try {
      const { data } = await api.patch(`/api/address/${addrId}/default`);
      setSavedAddresses(data.addresses || []);
      setSelectedAddressId(addrId);
      toast.success("Default address updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update default address");
    }
  };

  const handleContinueAuthenticated = async () => {
    if (showAddressForm) {
      if (!validateAddressForm()) return;
      if (serviceability && serviceability.serviceable === false) {
        toast.error(
          `Delivery is not available to PIN code ${form.pincode}. Please use a different address.`
        );
        return;
      }
      try {
        setLoading(true);
        const payload = buildAddressPayload();
        const res = editingAddressId
          ? await api.put(`/api/address/${editingAddressId}`, payload)
          : await api.post("/api/address", payload);
        navigateToPayWithAddress(res.data?.address || payload);
      } catch (err) {
        toast.error(err.response?.data?.message || "Failed to save address");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!selectedAddressObj) {
      toast.error("Please select or add a delivery address");
      return;
    }
    if (serviceability && serviceability.serviceable === false) {
      toast.error(
        `Delivery is not available to PIN code ${selectedAddressObj.pincode}. Please choose another address.`
      );
      return;
    }
    navigateToPayWithAddress(selectedAddressObj);
  };

  return (
    <div className="page">
      {/* STEP INDICATOR */}
      <div className="checkout-steps">
        <div className="step completed">
          <div className="circle green">✓</div>
          <span>Cart</span>
        </div>
        <div className="line yellow" />
        <div className="step active">
          <div className="circle yellow">2</div>
          <span className="active-text">
            {user ? "Delivery Address" : "Verify & Address"}
          </span>
        </div>
        <div className="line gray" />
        <div className="step">
          <div className="circle gray">3</div>
          <span>Payment</span>
        </div>
      </div>

      {/* CONTENT */}
      <div className="content">
        <h1>{user ? "SELECT DELIVERY ADDRESS" : "EXPRESS GUEST CHECKOUT"}</h1>
        <p className="subtitle">
          {user
            ? "Choose a saved delivery address or add a new one — no extra OTP required."
            : "Enter your WhatsApp mobile number and delivery address. Verify with a quick WhatsApp OTP to continue."}
        </p>

        <div className="card">
          {/* AUTHENTICATED SAVED ADDRESSES LIST */}
          {user && !addressesLoading && savedAddresses.length > 0 && !showAddressForm && (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <div className="section-title" style={{ margin: 0 }}>
                  <MapPin size={15} /> Saved Delivery Addresses ({savedAddresses.length})
                </div>
                <button
                  type="button"
                  className="small-btn"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressType("Home");
                    setSetAsDefault(false);
                    setForm({
                      ...EMPTY_FORM,
                      name: user.name || "",
                      phone: formatLocal10Phone(user.phone),
                      email: user.email || "",
                    });
                    setErrors({});
                    setShowAddressForm(true);
                  }}
                >
                  <Plus size={14} /> Add New Address
                </button>
              </div>

              <div className="saved-address-grid">
                {savedAddresses.map((addr) => {
                  const isSelected = selectedAddressId === addr._id;
                  return (
                    <div
                      key={addr._id}
                      onClick={() => setSelectedAddressId(addr._id)}
                      className={`saved-addr-card ${isSelected ? "selected" : ""}`}
                    >
                      <div className="saved-addr-top">
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                          <span className="addr-pill">{addr.addressType || "Home"}</span>
                          {addr.isDefault && <span className="addr-pill default">Default</span>}
                        </div>
                        {isSelected && <CheckCircle2 size={18} color="#ffeb00" />}
                      </div>

                      <div className="saved-addr-name">{addr.fullName}</div>
                      <div className="saved-addr-text">
                        {addr.addressLine1}
                        {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                        {addr.landmark ? ` (Near ${addr.landmark})` : ""}
                      </div>
                      <div className="saved-addr-text">
                        {addr.city}, {addr.state} - {addr.pincode}
                        {addr.country ? `, ${addr.country}` : ""}
                      </div>
                      <div className="saved-addr-phone">📞 {addr.phoneNumber}</div>

                      <div
                        className="saved-addr-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="addr-link"
                          onClick={() => handleEditAddress(addr)}
                        >
                          <Edit3 size={13} /> Edit
                        </button>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            className="addr-link"
                            onClick={() => handleSetDefaultAddress(addr._id)}
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="addr-link danger"
                          onClick={() => handleDeleteAddress(addr._id)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* GUEST QUICK VERIFY BANNER (FOR EXISTING CUSTOMERS WHO WANT TO LOAD SAVED ADDRESSES) */}
          {!user && guestOtpStep === "idle" && (
            <div className="guest-banner">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ShieldCheck size={18} color="#ffeb00" />
                <span>
                  Existing customer? Enter your WhatsApp number below and click{" "}
                  <strong>Verify Number First</strong> to load your saved addresses.
                </span>
              </div>
              <button
                type="button"
                className="small-btn"
                disabled={otpSubmitting}
                onClick={() => handleGuestSendOtp("phone_first")}
              >
                Verify Number First
              </button>
            </div>
          )}

          {/* ADDRESS FORM (SHOWN FOR GUESTS OR WHEN AUTH USER CLICKS ADD/EDIT) */}
          {(!user || showAddressForm) && (
            <>
              {user && savedAddresses.length > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span style={{ color: "#ffeb00", fontWeight: 700, fontSize: 14 }}>
                    {editingAddressId ? "Edit Saved Address" : "Add New Delivery Address"}
                  </span>
                  <button
                    type="button"
                    className="small-btn"
                    onClick={() => {
                      setEditingAddressId(null);
                      setShowAddressForm(false);
                    }}
                  >
                    ← Back to Saved Addresses
                  </button>
                </div>
              )}

              {/* Address Label */}
              <p className="label">Address Label</p>
              <div className="row">
                {["Home", "Work", "Other"].map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    className={addressType === lbl ? "active" : ""}
                    onClick={() => setAddressType(lbl)}
                  >
                    {lbl === "Home" && <Home size={16} />}
                    {lbl === "Work" && <Briefcase size={16} />}
                    {lbl === "Other" && <MapPin size={16} />}
                    {lbl}
                  </button>
                ))}
              </div>

              {/* Contact Information */}
              <div className="section-title">
                <User size={14} /> Contact Information
              </div>

              <div className="grid2">
                <div>
                  <label>Full Name *</label>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Full name"
                  />
                  {errors.name && <span className="error">{errors.name}</span>}
                </div>

                <div>
                  <label>WhatsApp Mobile Number *</label>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="10-digit WhatsApp number"
                  />
                  {errors.phone && <span className="error">{errors.phone}</span>}
                </div>
              </div>

              <label>Email Address (Optional)</label>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="For invoice & order receipts (optional)"
              />
              {errors.email && <span className="error">{errors.email}</span>}

              {/* Delivery Address */}
              <div className="section-title">
                <MapPin size={14} /> Delivery Address
              </div>

              <label>Address Line 1 *</label>
              <input
                name="address1"
                value={form.address1}
                onChange={handleChange}
                placeholder="House / Flat no., Building, Street"
              />
              {errors.address1 && <span className="error">{errors.address1}</span>}

              <div className="grid2">
                <div>
                  <label>Address Line 2 (Optional)</label>
                  <input
                    name="address2"
                    value={form.address2}
                    onChange={handleChange}
                    placeholder="Area / Colony"
                  />
                </div>
                <div>
                  <label>Landmark (Optional)</label>
                  <input
                    name="landmark"
                    value={form.landmark}
                    onChange={handleChange}
                    placeholder="Nearby landmark"
                  />
                </div>
              </div>

              <div className="grid3">
                <div>
                  <label>City *</label>
                  <input name="city" value={form.city} onChange={handleChange} />
                  {errors.city && <span className="error">{errors.city}</span>}
                </div>

                <div>
                  <label>State *</label>
                  <input name="state" value={form.state} onChange={handleChange} />
                  {errors.state && <span className="error">{errors.state}</span>}
                </div>

                <div>
                  <label>PIN Code *</label>
                  <input
                    name="pincode"
                    inputMode="numeric"
                    value={form.pincode}
                    onChange={handleChange}
                    maxLength={6}
                  />
                  {errors.pincode && <span className="error">{errors.pincode}</span>}
                </div>
              </div>

              <div className="grid2" style={{ alignItems: "center" }}>
                <div>
                  <label>Country</label>
                  <input name="country" value={form.country} onChange={handleChange} />
                </div>
                {user && (
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      cursor: "pointer",
                      marginTop: 14,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={setAsDefault}
                      onChange={(e) => setSetAsDefault(e.target.checked)}
                      style={{ width: 18, height: 18, minHeight: 18, margin: 0 }}
                    />
                    <span>Set as default address</span>
                  </label>
                )}
              </div>
            </>
          )}

          {/* LIVE SHIPROCKET PINCODE SERVICEABILITY BANNER */}
          {(checkingPincode || serviceability) && (
            <div
              style={{
                marginTop: 10,
                marginBottom: 14,
                padding: "12px 14px",
                borderRadius: 10,
                background: checkingPincode
                  ? "#2b2b2b"
                  : serviceability?.serviceable
                  ? "rgba(34, 197, 94, 0.12)"
                  : "rgba(239, 68, 68, 0.12)",
                border: `1px solid ${
                  checkingPincode
                    ? "#555"
                    : serviceability?.serviceable
                    ? "rgba(34, 197, 94, 0.45)"
                    : "rgba(239, 68, 68, 0.45)"
                }`,
                fontSize: 13,
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Truck size={18} color="#ffeb00" />
              {checkingPincode ? (
                <span style={{ color: "#d1d5db" }}>
                  Checking delivery availability for {activePincode}...
                </span>
              ) : serviceability?.serviceable ? (
                <div>
                  <div style={{ color: "#4ade80", fontWeight: 600 }}>
                    Delivery available to {serviceability.deliveryPincode}
                    {serviceability.estimatedDeliveryDate
                      ? ` · Est. arrival: ${serviceability.estimatedDeliveryDate}`
                      : ""}
                  </div>
                  <div style={{ color: "#cbd5e1", fontSize: 12, marginTop: 2 }}>
                    {serviceability.rateSource === "shiprocket"
                      ? `Live courier rates starting at ₹${Number(
                          serviceability.shippingCharge
                        ).toFixed(2)}`
                      : Number(serviceability.shippingCharge) > 0
                      ? `Standard shipping: ₹${Number(
                          serviceability.shippingCharge
                        ).toFixed(2)}`
                      : "Free shipping available"}
                    {" · "}
                    {serviceability.codAvailable
                      ? "COD & Online Payment available"
                      : "Online Payment available"}
                  </div>
                </div>
              ) : (
                <div style={{ color: "#f87171", fontWeight: 600 }}>
                  Sorry, PIN code {serviceability?.deliveryPincode} is currently not serviceable by
                  our courier partners.
                </div>
              )}
            </div>
          )}

          {/* INLINE WHATSAPP OTP VERIFICATION PANEL FOR GUESTS */}
          {!user && guestOtpStep === "otp_sent" && (
            <div className="otp-panel">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#ffeb00", fontWeight: 700, marginBottom: 8 }}>
                <ShieldCheck size={18} />
                <span>Verify WhatsApp OTP sent to +91 {form.phone}</span>
              </div>
              <p style={{ fontSize: 13, color: "#d1d5db", marginBottom: 12 }}>
                Enter the 6-digit verification code sent on WhatsApp to automatically sign in or
                register your MPACT account and continue to payment.
              </p>

              <div className="otp-row">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP"
                  value={guestOtp}
                  onChange={(e) => {
                    setGuestOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setOtpError("");
                  }}
                  style={{
                    margin: 0,
                    textAlign: "center",
                    letterSpacing: "6px",
                    fontSize: "18px",
                    fontWeight: 700,
                  }}
                />
                <button
                  type="button"
                  className="primary"
                  style={{ height: 48, padding: "0 24px", fontSize: 15 }}
                  disabled={otpSubmitting || guestOtp.length !== 6}
                  onClick={handleGuestVerifyOtp}
                >
                  {otpSubmitting ? "Verifying..." : "VERIFY & CONTINUE"}
                </button>
              </div>

              {otpError && (
                <p style={{ color: "#f87171", fontSize: 13, marginTop: 8 }}>{otpError}</p>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 12 }}>
                <button
                  type="button"
                  className="addr-link"
                  onClick={() => {
                    setGuestOtpStep("idle");
                    setGuestOtp("");
                    setOtpError("");
                  }}
                >
                  Edit Mobile Number
                </button>
                <button
                  type="button"
                  className="addr-link"
                  disabled={resendCooldown > 0 || otpSubmitting}
                  onClick={() => handleGuestSendOtp(guestOtpMode)}
                  style={{ opacity: resendCooldown > 0 ? 0.5 : 1 }}
                >
                  <RefreshCw size={12} />{" "}
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                </button>
              </div>
            </div>
          )}

          {/* ACTIONS */}
          <div className="actions">
            <button
              type="button"
              className="outline"
              onClick={() => navigate(isDirectBuy ? "/" : "/cart")}
            >
              Back to Cart
            </button>

            {user ? (
              showAddressForm && savedAddresses.length > 0 ? (
                <div style={{ display: "flex", gap: 10 }}>
                  <button
                    type="button"
                    className="outline"
                    style={{ flex: 1 }}
                    onClick={handleSaveAuthenticatedAddress}
                    disabled={loading}
                  >
                    {loading ? "Saving..." : "Save Address"}
                  </button>
                  <button
                    type="button"
                    className="primary"
                    style={{ flex: 1.3 }}
                    onClick={handleContinueAuthenticated}
                    disabled={loading}
                  >
                    {loading ? "Processing..." : "SAVE & CONTINUE"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="primary"
                  onClick={handleContinueAuthenticated}
                  disabled={loading}
                >
                  {loading ? "Processing..." : "CONTINUE TO PAYMENT"}
                </button>
              )
            ) : guestOtpStep === "idle" ? (
              <button
                type="button"
                className="primary"
                onClick={() => handleGuestSendOtp("with_address")}
                disabled={otpSubmitting}
              >
                {otpSubmitting ? "Sending WhatsApp OTP..." : "VERIFY WHATSAPP & CONTINUE"}
              </button>
            ) : (
              <button
                type="button"
                className="primary"
                onClick={handleGuestVerifyOtp}
                disabled={otpSubmitting || guestOtp.length !== 6}
              >
                {otpSubmitting ? "Verifying..." : "VERIFY OTP & CONTINUE"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* INTERNAL CSS */}
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }

        .page {
          background: #3a3a3a;
          min-height: 100vh;
          color: white;
          width: 100%;
          overflow-x: hidden;
        }

        .checkout-steps {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 14px;
          padding: 16px 12px;
          border-bottom: 1px solid #ffeb00;
          background: #1b1b1b;
          flex-wrap: wrap;
        }

        .step {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          color: #9ca3af;
          white-space: nowrap;
        }

        .circle {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          flex-shrink: 0;
        }

        .green { background: #22c55e; color: white; }
        .yellow { background: #ffeb00; color: black; }
        .gray { background: #4b5563; color: #d1d5db; }

        .active-text { color: #ffeb00; font-weight: bold; }
        .line { width: 42px; height: 2px; background: #4b5563; }
        .line.yellow { background: #ffeb00; }

        .content {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 40px 16px;
          width: 100%;
        }

        h1 {
          width: 900px;
          max-width: 100%;
          margin-bottom: 8px;
          text-align: left;
          font-family: 'Jersey 25', sans-serif;
          font-weight: 100;
          font-size: 32px;
          line-height: 1.2;
        }

        .subtitle {
          width: 900px;
          max-width: 100%;
          color: #cbd5f5;
          margin-bottom: 24px;
          text-align: left;
          font-size: 14px;
          line-height: 1.5;
        }

        .card {
          width: 900px;
          max-width: 100%;
          background: #1f1f1f;
          border: 2px solid #ffeb00;
          border-radius: 12px;
          padding: 28px;
        }

        .guest-banner {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
          background: rgba(255, 235, 0, 0.08);
          border: 1px solid rgba(255, 235, 0, 0.35);
          border-radius: 10px;
          padding: 12px 14px;
          margin-bottom: 18px;
          font-size: 13px;
          color: #e5e7eb;
        }

        .small-btn {
          background: transparent;
          border: 1.5px solid #ffeb00;
          color: #ffeb00;
          border-radius: 8px;
          padding: 7px 12px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
        }
        .small-btn:hover { background: #ffeb00; color: #000; }

        .saved-address-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 14px;
          margin-bottom: 18px;
        }

        .saved-addr-card {
          background: #272727;
          border: 1.5px solid #444;
          border-radius: 10px;
          padding: 14px;
          cursor: pointer;
          transition: border-color 0.2s, background 0.2s;
        }
        .saved-addr-card.selected {
          border-color: #ffeb00;
          background: rgba(255, 235, 0, 0.07);
        }

        .saved-addr-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }

        .addr-pill {
          font-size: 11px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          background: #3a3a3a;
          color: #ffeb00;
          border: 1px solid rgba(255, 235, 0, 0.4);
        }
        .addr-pill.default {
          background: rgba(34, 197, 94, 0.18);
          color: #4ade80;
          border-color: rgba(34, 197, 94, 0.4);
        }

        .saved-addr-name { font-weight: 700; font-size: 15px; margin-bottom: 4px; }
        .saved-addr-text { font-size: 13px; color: #d1d5db; line-height: 1.4; }
        .saved-addr-phone { font-size: 12px; color: #ffeb00; margin-top: 6px; font-weight: 600; }

        .saved-addr-actions {
          display: flex;
          gap: 12px;
          margin-top: 10px;
          padding-top: 8px;
          border-top: 1px solid #3f3f46;
        }

        .addr-link {
          background: none;
          border: none;
          color: #ffeb00;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 0;
        }
        .addr-link.danger { color: #f87171; }

        .otp-panel {
          margin-top: 14px;
          padding: 16px;
          border-radius: 10px;
          background: #262626;
          border: 1.5px solid #ffeb00;
        }

        .otp-row {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 12px;
          align-items: center;
        }

        .label { color: #ffeb00; margin-bottom: 8px; font-size: 14px; }
        .section-title {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #ffeb00;
          font-weight: bold;
          margin: 22px 0 12px;
          font-size: 14px;
        }

        label { display: block; margin-bottom: 6px; font-size: 14px; }

        input {
          width: 100%;
          padding: 13px 15px;
          border-radius: 10px;
          border: 1.5px solid #ffeb00;
          background: #2b2b2b;
          color: white;
          margin-bottom: 14px;
          font-size: 14px;
          min-height: 46px;
        }

        .row { display: flex; gap: 14px; margin-bottom: 16px; }
        .row button {
          flex: 1;
          height: 46px;
          border-radius: 10px;
          border: 2px solid #ffeb00;
          background: transparent;
          color: white;
          font-weight: bold;
          cursor: pointer;
          font-size: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }
        .row button.active { background: #ffeb00; color: black; }

        .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .grid3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; }

        .actions {
          display: grid;
          grid-template-columns: 1fr 1.5fr;
          gap: 16px;
          margin-top: 24px;
        }

        .outline {
          height: 52px;
          border-radius: 10px;
          border: 2px solid #ffeb00;
          background: transparent;
          color: white;
          font-weight: bold;
          cursor: pointer;
          font-size: 14px;
        }

        .primary {
          height: 52px;
          border-radius: 10px;
          background: #ffeb00;
          border: none;
          color: black;
          font-weight: bold;
          font-size: 17px;
          cursor: pointer;
        }
        .primary:disabled, .outline:disabled { opacity: 0.6; cursor: not-allowed; }

        .error {
          color: #ef4444;
          font-size: 12px;
          margin-top: -10px;
          display: block;
          margin-bottom: 10px;
        }

        @media (max-width: 768px) {
          .card { padding: 20px; }
          .grid2, .grid3, .actions, .otp-row { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
};

export default Checkout;
