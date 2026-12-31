import { useState, useEffect } from "react";
import { Phone, ShieldCheck, ArrowLeft, RefreshCw } from "lucide-react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";

const styles = {
  container: {
    minHeight:
      "calc(100dvh - var(--navbar-height, 92px) - var(--promo-offset, 0px) - var(--safe-top, 0px))",
    backgroundColor: "#404040",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "1rem",
    boxSizing: "border-box",
    position: "relative",
  },
  wrapper: {
    width: "100%",
    maxWidth: "460px",
  },
  backLink: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "white",
    fontSize: "0.875rem",
    textDecoration: "none",
    marginBottom: "0.75rem",
    cursor: "pointer",
  },
  loginBox: {
    width: "100%",
    border: "2px solid #ffeb00",
    borderRadius: "0.75rem",
    backgroundColor: "#262626",
    padding: "2rem 1.75rem",
    boxSizing: "border-box",
  },
  header: {
    textAlign: "center",
    marginBottom: "2rem",
  },
  title: {
    fontSize: "2.5rem",
    fontWeight: "bold",
    color: "#ffeb00",
    marginBottom: "0.5rem",
  },
  subtitle: {
    color: "#a3a3a3",
    fontSize: "0.9rem",
    lineHeight: 1.45,
  },
  formGroup: {
    marginBottom: "1.25rem",
  },
  label: {
    display: "block",
    color: "white",
    fontSize: "0.875rem",
    marginBottom: "0.5rem",
    fontWeight: 600,
  },
  inputWrapper: {
    display: "flex",
    alignItems: "stretch",
    border: "2px solid #ffeb00",
    borderRadius: "0.5rem",
    overflow: "hidden",
    backgroundColor: "#3a3a3a",
  },
  prefixBox: {
    display: "flex",
    alignItems: "center",
    gap: "0.45rem",
    padding: "0 0.85rem",
    backgroundColor: "#1f1f1f",
    borderRight: "1px solid rgba(255, 235, 0, 0.35)",
    color: "#ffeb00",
    fontWeight: 700,
    fontSize: "0.95rem",
    flexShrink: 0,
    userSelect: "none",
  },
  phoneInput: {
    flex: 1,
    width: "100%",
    backgroundColor: "#3a3a3a",
    color: "#ffffff",
    border: "none",
    padding: "0.8rem 1rem",
    fontSize: "1rem",
    outline: "none",
    boxSizing: "border-box",
    minWidth: 0,
  },
  otpInput: {
    width: "100%",
    backgroundColor: "#3a3a3a",
    color: "white",
    border: "2px solid #ffeb00",
    borderRadius: "0.5rem",
    padding: "0.85rem 1rem",
    fontSize: "1.35rem",
    letterSpacing: "0.5rem",
    textAlign: "center",
    fontWeight: 700,
    outline: "none",
    boxSizing: "border-box",
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#ffeb00",
    color: "#000",
    fontWeight: "700",
    padding: "0.85rem",
    borderRadius: "0.5rem",
    border: "none",
    cursor: "pointer",
    fontSize: "1rem",
    letterSpacing: "0.5px",
    transition: "opacity 0.2s",
    marginTop: "0.5rem",
  },
  secondaryRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: "1rem",
    fontSize: "0.85rem",
    color: "#d4d4d4",
  },
  linkButton: {
    background: "none",
    border: "none",
    color: "#ffeb00",
    fontWeight: 600,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: "0.35rem",
    padding: 0,
    fontSize: "0.85rem",
  },
  badge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.4rem",
    backgroundColor: "rgba(34, 197, 94, 0.14)",
    border: "1px solid rgba(34, 197, 94, 0.4)",
    color: "#4ade80",
    borderRadius: "999px",
    padding: "0.3rem 0.8rem",
    fontSize: "0.75rem",
    fontWeight: 600,
    marginBottom: "1rem",
  },
  errorBox: {
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    border: "1px solid rgba(239, 68, 68, 0.45)",
    color: "#fca5a5",
    borderRadius: "0.5rem",
    padding: "0.65rem 0.85rem",
    fontSize: "0.85rem",
    marginBottom: "1rem",
  },
  helperNote: {
    textAlign: "center",
    color: "#9ca3af",
    fontSize: "0.8rem",
    marginTop: "1.25rem",
    lineHeight: 1.5,
  },
};

export default function LoginPage() {
  const [step, setStep] = useState("phone"); // "phone" | "otp"
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const { login, user } = useAuth();

  // If already logged in, send them where they intended to go
  useEffect(() => {
    if (user) {
      const target =
        location.state?.from || (user.role === "admin" ? "/admindashboard" : "/");
      navigate(target, { replace: true });
    }
  }, [user, navigate, location.state]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handlePhoneChange = (e) => {
    let digits = e.target.value.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    setPhone(digits.slice(0, 10));
    setErrorMsg("");
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;

    if (phone.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit WhatsApp mobile number.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");
      const { data } = await api.post("/api/auth/whatsapp/request-otp", { phone });
      setStep("otp");
      setOtp("");
      setResendCooldown(data.resendCooldownSeconds ?? 30);
      toast.success("OTP sent to your WhatsApp number");
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to send WhatsApp OTP";
      setErrorMsg(msg);
      if (err.response?.data?.retryAfterSeconds) {
        setResendCooldown(err.response.data.retryAfterSeconds);
      }
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!/^\d{6}$/.test(otp.trim())) {
      setErrorMsg("Please enter the 6-digit OTP sent to your WhatsApp.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg("");
      const { data } = await api.post("/api/auth/whatsapp/verify-otp", {
        phone,
        otp: otp.trim(),
      });

      login(data.user, data.token);
      toast.success(
        data.isNewCustomer
          ? "Welcome to MPACT! Your account is ready."
          : "Logged in successfully!"
      );

      const target =
        location.state?.from ||
        (data.user?.role === "admin" ? "/admindashboard" : "/");
      navigate(target, { replace: true });
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid or expired OTP";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={styles.container}>
      <style>{`
        .mpact-otp-input:-webkit-autofill,
        .mpact-otp-input:-webkit-autofill:hover,
        .mpact-otp-input:-webkit-autofill:focus,
        .mpact-otp-input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #3a3a3a inset !important;
          -webkit-text-fill-color: #ffffff !important;
          caret-color: #ffffff !important;
          transition: background-color 5000s ease-in-out 0s;
        }
        @media (max-width: 480px) {
          .mpact-login-box {
            padding: 1.5rem 1.25rem !important;
          }
        }
      `}</style>
      <div style={styles.wrapper}>
        <Link to="/" style={styles.backLink}>
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </Link>

        <div style={styles.loginBox} className="mpact-login-box">
          <div style={styles.header}>
            <div style={styles.badge}>
              <ShieldCheck size={14} />
              <span>WhatsApp Verification</span>
            </div>
            <h1 style={styles.title}>
              {step === "phone" ? "WELCOME TO MPACT" : "VERIFY WHATSAPP OTP"}
            </h1>
            <p style={styles.subtitle}>
              {step === "phone"
                ? "Enter your WhatsApp mobile number to sign in or create your account."
                : `Enter the 6-digit code sent on WhatsApp to +91 ${phone}`}
            </p>
          </div>

          {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

          {step === "phone" ? (
            <form onSubmit={handleSendOtp}>
              <div style={styles.formGroup}>
                <label style={styles.label}>WhatsApp Mobile Number</label>
                <div style={styles.inputWrapper}>
                  <div style={styles.prefixBox}>
                    <Phone size={16} color="#ffeb00" />
                    <span>+91</span>
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="10-digit WhatsApp number"
                    style={styles.phoneInput}
                    className="mpact-otp-input"
                    maxLength={10}
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || phone.length !== 10}
                style={{
                  ...styles.primaryButton,
                  opacity: submitting || phone.length !== 10 ? 0.6 : 1,
                  cursor: submitting || phone.length !== 10 ? "not-allowed" : "pointer",
                }}
              >
                {submitting ? "SENDING OTP..." : "SEND WHATSAPP OTP"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp}>
              <div style={styles.formGroup}>
                <label style={styles.label}>6-Digit WhatsApp OTP</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setErrorMsg("");
                  }}
                  placeholder="• • • • • •"
                  style={styles.otpInput}
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={submitting || otp.length !== 6}
                style={{
                  ...styles.primaryButton,
                  opacity: submitting || otp.length !== 6 ? 0.6 : 1,
                  cursor: submitting || otp.length !== 6 ? "not-allowed" : "pointer",
                }}
              >
                {submitting ? "VERIFYING..." : "VERIFY & CONTINUE"}
              </button>

              <div style={styles.secondaryRow}>
                <button
                  type="button"
                  style={styles.linkButton}
                  onClick={() => {
                    setStep("phone");
                    setOtp("");
                    setErrorMsg("");
                  }}
                >
                  Change Number
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || submitting}
                  onClick={handleSendOtp}
                  style={{
                    ...styles.linkButton,
                    opacity: resendCooldown > 0 || submitting ? 0.5 : 1,
                    cursor: resendCooldown > 0 || submitting ? "not-allowed" : "pointer",
                  }}
                >
                  <RefreshCw size={13} />
                  <span>
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
