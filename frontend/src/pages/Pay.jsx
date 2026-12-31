// import React, { useEffect, useState } from "react";
// import { useNavigate, useLocation, useParams } from "react-router-dom";
// import api from "../api/axios";
// import { getOrderByIdApi } from "../api/ordersApi";
// import toast from "react-hot-toast";

// const Pay = () => {
//   const navigate = useNavigate();
//   const location = useLocation();
//   const { orderId: paramOrderId } = useParams();

//   const orderId = location.state?.orderId || paramOrderId;

//   const [order, setOrder] = useState(null);
//   const [loading, setLoading] = useState(true);

//   const [paymentMethod, setPaymentMethod] = useState("Razorpay");
//   const [couponCode, setCouponCode] = useState("");
//   const [discount, setDiscount] = useState(0);
//   const [taxAmount, setTaxAmount] = useState(0);
//   const [finalAmount, setFinalAmount] = useState(0);
//   const [couponError, setCouponError] = useState("");
//   const [couponLoading, setCouponLoading] = useState(false);

//   const [showCancelModal, setShowCancelModal] = useState(false);
//   const isDirectBuy = order?.orderType === "direct";

//   /* ================= FETCH ORDER ================= */
//   useEffect(() => {
//     if (!orderId) {
//       navigate("/");
//       return;
//     }

//     const fetchOrder = async () => {
//       try {
//         const res = await getOrderByIdApi(orderId);
//         setOrder(res.data);
//         setDiscount(res.data.discount || 0);
//         setTaxAmount(res.data.taxAmount || 0);
//         setFinalAmount(res.data.totalAmount || 0);
//       } catch (err) {
//         console.error("Failed to fetch order:", err);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchOrder();
//   }, [orderId, navigate]);

//   /* ================= BODY SCROLL LOCK ================= */
//   useEffect(() => {
//     document.body.style.overflow = showCancelModal ? "hidden" : "auto";
//   }, [showCancelModal]);

//   useEffect(() => {
//     return () => {
//       document.body.style.overflow = "auto";
//     };
//   }, []);

//   /* ================= APPLY COUPON ================= */
//   const applyCoupon = async () => {
//     if (!couponCode.trim()) return;

//     setCouponLoading(true);
//     setCouponError("");

//     try {
//       const { data } = await api.post("/api/coupons/apply-on-order", {
//         orderId,
//         code: couponCode.trim(),
//       });

//       setDiscount(data.discount);
//       setTaxAmount(data.taxAmount);
//       setFinalAmount(data.totalAmount);
//     } catch (err) {
//       setCouponError(err.response?.data?.message || "Failed to apply coupon");
//       setDiscount(order.discount || 0);
//       setTaxAmount(order.taxAmount || 0);
//       setFinalAmount(order.totalAmount || 0);
//     } finally {
//       setCouponLoading(false);
//     }
//   };

//   /* ================= RAZORPAY PAYMENT ================= */
//   const handlePay = async () => {
//     try {
//       setPaymentMethod("Razorpay");
//       console.log("Selected Payment Method:", paymentMethod);

//       const { data } = await api.post("/api/payment/create-order", { orderId });

//       const options = {
//         key: data.key,
//         amount: data.amount,
//         currency: data.currency,
//         name: "MPACT",
//         description: "Order Payment",
//         order_id: data.razorpayOrderId,

//         handler: async function (response) {
//           navigate("/order-success", { state: { orderId } });

//           try {
//             await api.post("/api/payment/verify", {
//               razorpay_order_id: response.razorpay_order_id,
//               razorpay_payment_id: response.razorpay_payment_id,
//               razorpay_signature: response.razorpay_signature,
//               orderId,
//             });
//           } catch (err) {
//             console.error("Verification failed:", err);
//           }
//         },

//         modal: {
//           ondismiss: function () {
//             document.body.style.overflow = "auto";
//             setShowCancelModal(true);
//           },
//         },

//         theme: { color: "#facc15" },
//       };

//       const razorpay = new window.Razorpay(options);
//       razorpay.open();
//     } catch (err) {
//       console.error(err);
//       toast.error("Payment failed");
//     }
//   };

//   /* ================= COD ================= */
//   const handleCOD = async () => {
//     try {
//       setPaymentMethod("COD");
//       console.log("Selected Payment Method:", paymentMethod);

//       await api.put("/api/orders/update-payment-method", {
//         orderId,
//         paymentMethod: "COD",
//       });

//       toast.success("Order placed successfully (Cash on Delivery)");
//       navigate("/order-success", { state: { orderId } });
//     } catch (err) {
//       console.error(err);
//       toast.error("Failed to place order");
//     }
//   };

//   if (!orderId) return <p>No order found</p>;
//   if (loading) return <p style={{ color: "white", textAlign: "center", paddingTop: "40px" }}>Loading...</p>;
//   if (!order) return <p style={{ color: "white", textAlign: "center" }}>Order not found</p>;

//   const subtotal =
//     order.subtotal ??
//     order.orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

//   /* ================= UI ================= */
//   return (
//     <>
//       {/* Injected responsive CSS */}
//       <style>{`
//         .pay-page {
//           min-height: 100vh;
//           background: #1b1b1b;
//           display: flex;
//           justify-content: center;
//           align-items: center;
//           color: white;
//           padding: 16px;
//           box-sizing: border-box;
//         }

//         .pay-card {
//           width: 100%;
//           max-width: 420px;
//           border: 2px solid #facc15;
//           border-radius: 18px;
//           padding: 28px 24px;
//           box-sizing: border-box;
//         }

//         .pay-card h2 {
//           margin: 0 0 20px 0;
//           font-size: clamp(16px, 4vw, 20px);
//           letter-spacing: 1px;
//           color: #facc15;
//         }

//         .pay-row {
//           display: flex;
//           justify-content: space-between;
//           margin-bottom: 14px;
//           font-size: clamp(13px, 3.5vw, 15px);
//           gap: 8px;
//         }

//         .pay-total {
//           display: flex;
//           justify-content: space-between;
//           font-size: clamp(16px, 4.5vw, 20px);
//           font-weight: bold;
//           color: #facc15;
//           margin-bottom: 20px;
//           gap: 8px;
//         }

//         .pay-coupon-box {
//           display: flex;
//           gap: 8px;
//           margin: 16px 0;
//           flex-wrap: nowrap;
//         }

//         .pay-coupon-input {
//           flex: 1;
//           min-width: 0;
//           padding: 10px 12px;
//           border-radius: 8px;
//           border: 1px solid #facc15;
//           background: transparent;
//           color: white;
//           font-size: clamp(13px, 3.5vw, 15px);
//           outline: none;
//           box-sizing: border-box;
//         }

//         .pay-coupon-input::placeholder {
//           color: #aaa;
//           font-size: clamp(11px, 3vw, 14px);
//         }

//         .pay-coupon-btn {
//           background: #facc15;
//           border: none;
//           border-radius: 8px;
//           padding: 0 14px;
//           cursor: pointer;
//           font-weight: bold;
//           color: black;
//           font-size: clamp(12px, 3vw, 14px);
//           white-space: nowrap;
//           flex-shrink: 0;
//           height: 42px;
//         }

//         .pay-coupon-btn:disabled {
//           opacity: 0.7;
//           cursor: not-allowed;
//         }

//         .pay-error {
//           color: #ef4444;
//           font-size: clamp(12px, 3vw, 14px);
//           margin-bottom: 10px;
//         }

//         .pay-discount-row {
//           display: flex;
//           justify-content: space-between;
//           margin-bottom: 14px;
//           color: #22c55e;
//           font-size: clamp(13px, 3.5vw, 15px);
//         }

//         .pay-btn {
//           width: 100%;
//           height: 48px;
//           background: #facc15;
//           border: none;
//           border-radius: 12px;
//           font-weight: bold;
//           cursor: pointer;
//           color: black;
//           font-size: clamp(13px, 3.5vw, 15px);
//           letter-spacing: 0.5px;
//           transition: opacity 0.2s;
//         }

//         .pay-btn:hover {
//           opacity: 0.9;
//         }

//         .pay-cod-btn {
//           width: 100%;
//           height: 48px;
//           background: transparent;
//           border: 2px solid #facc15;
//           border-radius: 12px;
//           font-weight: bold;
//           cursor: pointer;
//           color: #facc15;
//           margin-top: 10px;
//           font-size: clamp(13px, 3.5vw, 15px);
//           letter-spacing: 0.5px;
//           transition: background 0.2s, color 0.2s;
//         }

//         .pay-cod-btn:hover {
//           background: rgba(250, 204, 21, 0.1);
//         }

//         hr.pay-divider {
//           border: none;
//           border-top: 1px solid #444;
//           margin: 8px 0 16px 0;
//         }

//         /* Cancel Modal */
//         .pay-modal-overlay {
//           position: fixed;
//           inset: 0;
//           background-color: rgba(0, 0, 0, 0.65);
//           display: flex;
//           justify-content: center;
//           align-items: center;
//           z-index: 9999;
//           padding: 16px;
//           box-sizing: border-box;
//         }

//         .pay-modal {
//           background: #1f1f1f;
//           border: 2px solid #facc15;
//           border-radius: 12px;
//           padding: 28px 24px;
//           width: 100%;
//           max-width: 340px;
//           text-align: center;
//           color: white;
//           box-sizing: border-box;
//         }

//         .pay-modal h3 {
//           color: #facc15;
//           margin: 0 0 10px 0;
//           font-size: clamp(16px, 4vw, 19px);
//         }

//         .pay-modal p {
//           font-size: clamp(13px, 3.5vw, 15px);
//           color: #ccc;
//           margin: 0;
//         }

//         .pay-modal-actions {
//           display: flex;
//           gap: 12px;
//           margin-top: 20px;
//           justify-content: center;
//           flex-wrap: wrap;
//         }

//         .pay-modal-primary {
//           background: #facc15;
//           border: none;
//           padding: 10px 20px;
//           border-radius: 8px;
//           font-weight: bold;
//           cursor: pointer;
//           color: black;
//           font-size: clamp(13px, 3.5vw, 14px);
//           flex: 1;
//           min-width: 110px;
//         }

//         .pay-modal-secondary {
//           background: transparent;
//           border: 1px solid #facc15;
//           color: #facc15;
//           padding: 10px 20px;
//           border-radius: 8px;
//           cursor: pointer;
//           font-size: clamp(13px, 3.5vw, 14px);
//           flex: 1;
//           min-width: 110px;
//         }

//         @media (max-width: 400px) {
//           .pay-card {
//             padding: 20px 16px;
//             border-radius: 14px;
//           }

//           .pay-modal {
//             padding: 22px 16px;
//           }
//         }
//       `}</style>

//       <div className="pay-page">
//         <div className="pay-card">
//           <h2>ORDER SUMMARY</h2>

//           <div className="pay-row">
//             <span>Subtotal</span>
//             <span>₹{subtotal}</span>
//           </div>

//           {/* COUPON INPUT */}
//           <div className="pay-coupon-box">
//             <input
//               type="text"
//               placeholder="Enter coupon code"
//               value={couponCode}
//               disabled={discount > 0}
//               onChange={(e) => setCouponCode(e.target.value)}
//               className="pay-coupon-input"
//               style={{ opacity: discount > 0 ? 0.6 : 1 }}
//             />
//             <button
//               className="pay-coupon-btn"
//               onClick={applyCoupon}
//               disabled={couponLoading || discount > 0}
//             >
//               {discount > 0 ? "Applied" : couponLoading ? "Applying..." : "Apply"}
//             </button>
//           </div>

//           {couponError && <p className="pay-error">{couponError}</p>}

//           {discount > 0 && (
//             <div className="pay-discount-row">
//               <span>Coupon Discount</span>
//               <span>-₹{discount}</span>
//             </div>
//           )}

//           <div className="pay-row">
//             <span>Tax</span>
//             <span>₹{taxAmount.toFixed(2)}</span>
//           </div>

//           <hr className="pay-divider" />

//           <div className="pay-total">
//             <span>Total</span>
//             <span>₹{finalAmount.toFixed(2)}</span>
//           </div>

//           <button className="pay-btn" onClick={handlePay}>
//             PROCEED TO PAY
//           </button>

//           <button className="pay-cod-btn" onClick={handleCOD}>
//             CASH ON DELIVERY
//           </button>
//         </div>

//         {/* CANCEL MODAL */}
//         {showCancelModal && (
//           <div className="pay-modal-overlay">
//             <div className="pay-modal">
//               <h3>Payment Cancelled</h3>
//               <p>You cancelled the payment. What would you like to do?</p>

//               <div className="pay-modal-actions">
//                 <button
//                   className="pay-modal-primary"
//                   onClick={() => navigate(isDirectBuy ? "/" : "/cart")}
//                 >
//                   {isDirectBuy ? "Go Home" : "Go to Cart"}
//                 </button>
//                 <button
//                   className="pay-modal-secondary"
//                   onClick={() => setShowCancelModal(false)}
//                 >
//                   Stay here
//                 </button>
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </>
//   );
// };

// export default Pay;

import React, { useEffect, useState, useRef } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import api from "../api/axios";
import { getOrderByIdApi } from "../api/ordersApi";
import { clearCartCouponApi } from "../api/cartApi";
import { useCart } from "../context/CartContext";
import toast from "react-hot-toast";
import { fetchCheckoutShippingRates } from "../api/shiprocketApi";

const Pay = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { orderId: paramOrderId } = useParams();

  const orderId = location.state?.orderId || paramOrderId;
  const shippingAddress = location.state?.shippingAddress;
  const directBuy = location.state?.directBuy;
  const directProduct = location.state?.product;

  const { cartItems, cartMeta, refreshCart, clearCouponInCart } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPayDisabled, setIsPayDisabled] = useState(false);
  const [isCodDisabled, setIsCodDisabled] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [finalAmount, setFinalAmount] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponApplied, setCouponApplied] = useState(false);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const currentIsDirectBuy = directBuy || order?.orderType === "direct";

  const [storeSettings, setStoreSettings] = useState({
    shippingChargeEnabled: true,
    shippingCharge: 40,
    codEnabled: true,
    codFeeType: "fixed",
    codCharge: 0,
    codPercentageFee: 0,
    useDynamicShiprocketRates: true,
  });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [shippingRatesLoading, setShippingRatesLoading] = useState(false);
  const [availableCouriers, setAvailableCouriers] = useState([]);
  const [selectedCourier, setSelectedCourier] = useState(null);
  const [courierDropdownOpen, setCourierDropdownOpen] = useState(false);
  const courierDropdownRef = useRef(null);
  const [rateSource, setRateSource] = useState("flat");
  const [isPincodeServiceable, setIsPincodeServiceable] = useState(true);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (
        courierDropdownRef.current &&
        !courierDropdownRef.current.contains(e.target)
      ) {
        setCourierDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setCourierDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const formatCourierEta = (courier) => {
    if (!courier) return "";
    const days = Number(courier.estimatedDeliveryDays);
    if (Number.isFinite(days) && days > 0) {
      return `ETA: ${days} ${days === 1 ? "day" : "days"}`;
    }
    if (courier.etd) {
      const parsed = new Date(courier.etd);
      if (!Number.isNaN(parsed.getTime())) {
        const diffDays = Math.max(
          1,
          Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        );
        return `ETA: ${diffDays} ${diffDays === 1 ? "day" : "days"}`;
      }
      return `ETA: ${courier.etd}`;
    }
    return "";
  };

  const flatShippingCharge = storeSettings.shippingChargeEnabled
    ? Math.max(Number(storeSettings.shippingCharge) || 0, 0)
    : 0;

  const effectiveShippingCharge = orderId
    ? Number(order?.shippingCharge ?? flatShippingCharge)
    : rateSource === "shiprocket" && selectedCourier
    ? Math.max(Number(selectedCourier.freightCharge ?? selectedCourier.rate) || 0, 0)
    : flatShippingCharge;

  const codEnabled = Boolean(storeSettings.codEnabled);

  const previewSubtotal =
    order?.subtotal ??
    (currentIsDirectBuy
      ? Number(directProduct?.price || 0) * Number(directProduct?.qty || 1)
      : cartItems.reduce(
          (sum, item) => sum + (item.price || item.product?.price || 0) * item.quantity,
          0
        ));
  const codCalculationBase = Math.max(previewSubtotal - (couponApplied ? Number(discount || 0) : Number(order?.discount || 0)), 0);

  const effectiveCodCharge = !codEnabled
    ? 0
    : storeSettings.codFeeType === "percentage"
    ? Math.round(Math.round(codCalculationBase * 100) * Math.max(Number(storeSettings.codPercentageFee) || 0, 0) / 100) / 100
    : Math.round(Math.max(Number(storeSettings.codCharge) || 0, 0) * 100) / 100;

  useEffect(() => {
    const fetchStoreSettings = async () => {
      try {
        const { data } = await api.get("/api/store-settings");
        setStoreSettings({
          shippingChargeEnabled: Boolean(data.shippingChargeEnabled),
          shippingCharge: Number(data.shippingCharge ?? 40),
          codEnabled: Boolean(data.codEnabled),
          codFeeType: data.codFeeType === "percentage" ? "percentage" : "fixed",
          codCharge: Number(data.codCharge ?? data.codFixedFee ?? 0),
          codPercentageFee: Number(data.codPercentageFee ?? 0),
          useDynamicShiprocketRates: data.useDynamicShiprocketRates !== false,
        });
      } catch (err) {
        console.error("Failed to fetch store settings:", err);
      } finally {
        setSettingsLoaded(true);
      }
    };

    fetchStoreSettings();
  }, []);

  /* ================= FETCH DYNAMIC SHIPROCKET COURIER RATES ================= */
  useEffect(() => {
    if (orderId || !settingsLoaded) return;
    if (!storeSettings.useDynamicShiprocketRates) {
      setRateSource("flat");
      setAvailableCouriers([]);
      setSelectedCourier(null);
      setIsPincodeServiceable(true);
      return;
    }

    const pincode = String(shippingAddress?.pincode || "").trim();
    if (!/^\d{6}$/.test(pincode)) return;

    let cancelled = false;
    const loadRates = async () => {
      try {
        setShippingRatesLoading(true);
        const payload = {
          pincode,
          paymentMethod: "Razorpay",
        };
        if (directBuy && directProduct) {
          payload.orderItems = [
            {
              product: directProduct._id,
              qty: directProduct.qty || 1,
              price: directProduct.price,
            },
          ];
        }

        const { data } = await fetchCheckoutShippingRates(payload);
        if (cancelled) return;

        setIsPincodeServiceable(data.serviceable !== false);
        setRateSource(data.rateSource || "flat");
        const sortedCouriers = [...(data.couriers || [])].sort(
          (a, b) =>
            Number(a.freightCharge ?? a.rate ?? 0) -
            Number(b.freightCharge ?? b.rate ?? 0)
        );
        setAvailableCouriers(sortedCouriers);
        setSelectedCourier(sortedCouriers[0] || data.selectedCourier || null);
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch live Shiprocket rates:", err);
          setRateSource("flat");
          setAvailableCouriers([]);
          setSelectedCourier(null);
        }
      } finally {
        if (!cancelled) {
          setShippingRatesLoading(false);
        }
      }
    };

    loadRates();
    return () => {
      cancelled = true;
    };
  }, [orderId, settingsLoaded, storeSettings, shippingAddress?.pincode, directBuy, directProduct, cartItems.length]);

  const isCompletingOrderRef = useRef(false);
  const couponStateRef = useRef({ couponCode, couponApplied, discount });

  useEffect(() => {
    couponStateRef.current = { couponCode, couponApplied, discount };
  }, [couponCode, couponApplied, discount]);

  /* ================= CHECKOUT MOUNT / UNMOUNT LIFECYCLE ================= */
  useEffect(() => {
    console.log("CHECKOUT MOUNTED");

    return () => {
      if (!isCompletingOrderRef.current) {
        const activeCode = couponStateRef.current.couponCode;
        const activeDiscount = couponStateRef.current.discount;
        const isApplied = couponStateRef.current.couponApplied;

        console.log("CHECKOUT EXITING - CLEARING COUPON");
        console.log("CLEARING COUPON:", {
          couponCode: activeCode,
          appliedCoupon: isApplied ? activeCode : null,
          couponDiscount: activeDiscount,
        });

        // Clear any stored coupon keys
        localStorage.removeItem("appliedCoupon");
        localStorage.removeItem("couponCode");
        localStorage.removeItem("couponDiscount");
        localStorage.removeItem("couponApplied");
        sessionStorage.removeItem("appliedCoupon");
        sessionStorage.removeItem("couponCode");
        sessionStorage.removeItem("couponDiscount");
        sessionStorage.removeItem("couponApplied");

        // Clear backend cart coupon and CartContext meta
        clearCouponInCart()
          .then(() => {
            console.log("COUPON CLEARED");
          })
          .catch((err) => {
            console.error("Failed to clear cart coupon on unmount:", err);
          });
      }
    };
  }, []);


  /* ================= FETCH ORDER SUMMARY ================= */
  useEffect(() => {
    const fetchOrderSummary = async () => {
      try {
        if (orderId) {
          console.log("Selected Payment Method:", "Pending - order has already been created");
          console.log("Request Payload:", { orderId });

          const res = await getOrderByIdApi(orderId);
          setOrder(res.data);
          setCouponCode(res.data.appliedCoupon?.code || "");
          setDiscount(res.data.discount || 0);
          setTaxAmount(res.data.taxAmount || 0);
          setFinalAmount(res.data.totalAmount || 0);
          setCouponApplied(Boolean(res.data.discount));
          return;
        }

        if (!directBuy && cartItems.length > 0) {
          const currentSubtotal = cartItems.reduce(
            (sum, item) => sum + (item.price || item.product?.price || 0) * item.quantity,
            0
          );

          const taxRate = 0.05;
          if (couponApplied && discount > 0) {
            const taxable = Math.max(currentSubtotal - discount, 0);
            const currentTax = Math.round(taxable * taxRate * 100) / 100;
            setTaxAmount(currentTax);
            setFinalAmount(
              Math.round((taxable + currentTax + effectiveShippingCharge) * 100) / 100
            );
          } else {
            const draftTaxAmount = Math.round(currentSubtotal * taxRate * 100) / 100;
            setDiscount(0);
            setCouponApplied(false);
            setTaxAmount(draftTaxAmount);
            setFinalAmount(
              Math.round((currentSubtotal + draftTaxAmount + effectiveShippingCharge) * 100) / 100
            );
          }
        } else if (directBuy && directProduct) {
          const directSubtotal = Number(directProduct.price || 0) * Number(directProduct.qty || 1);
          setDiscount(0);
          setCouponApplied(false);
          const taxRate = 0.05;
          const draftTaxAmount = Math.round(directSubtotal * taxRate * 100) / 100;
          setTaxAmount(draftTaxAmount);
          setFinalAmount(
            Math.round((directSubtotal + draftTaxAmount + effectiveShippingCharge) * 100) / 100
          );
        }
      } catch (err) {
        console.error("Failed to fetch order summary:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrderSummary();
  }, [orderId, cartItems, cartMeta, directBuy, directProduct, storeSettings, effectiveShippingCharge]);

  /* ================= BODY SCROLL LOCK ================= */
  useEffect(() => {
    document.body.style.overflow = showCancelModal ? "hidden" : "auto";
  }, [showCancelModal]);

  useEffect(() => {
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  /* ================= APPLY COUPON ================= */
  const applyCoupon = async () => {
    if (!couponCode.trim()) return;

    setCouponLoading(true);
    setCouponError("");

    try {
      let data;
      const createdOrderId = orderId || order?._id;

      if (createdOrderId) {
        // If order document already exists in DB, apply directly on order
        const res = await api.post("/api/coupons/apply-on-order", {
          orderId: createdOrderId,
          code: couponCode.trim(),
        });
        data = res.data;
      } else {
        // Draft order (before order creation in DB)
        const payload = {
          code: couponCode.trim(),
          pincode: shippingAddress?.pincode,
          selectedCourierId: selectedCourier?.courierCompanyId,
        };
        if (directBuy && directProduct) {
          payload.items = [
            {
              product: directProduct._id,
              price: directProduct.price,
              quantity: directProduct.qty || 1,
            },
          ];
        }
        const res = await api.post("/api/coupons/validate-cart", payload);
        data = res.data;
      }

      const updatedOrder = {
        ...(order || {}),
        subtotal: data.subtotal,
        discount: data.discount,
        taxAmount: data.taxAmount,
        shippingCharge: data.shippingCharge ?? effectiveShippingCharge,
        totalAmount: data.totalAmount,
        appliedCoupon: { code: couponCode.trim(), discount: data.discount },
      };

      setOrder(updatedOrder);
      setDiscount(data.discount);
      setTaxAmount(data.taxAmount);
      setFinalAmount(data.totalAmount);
      setCouponApplied(true);
      if (!directBuy) {
        await refreshCart();
      }
      console.log("COUPON APPLIED:", { code: couponCode.trim(), discount: data.discount });
    } catch (err) {
      setCouponError(err.response?.data?.message || err.message || "Failed to apply coupon");
      setCouponApplied(false);
      setDiscount(order?.discount || 0);
      setTaxAmount(order?.taxAmount || 0);
      setFinalAmount(order?.totalAmount || finalAmount);
    } finally {
      setCouponLoading(false);
    }
  };

  /* ================= RAZORPAY PAYMENT ================= */
  const handlePay = async () => {
    if (isPayDisabled) return;

    try {
      setIsPayDisabled(true);
      let createdOrderId = orderId || order?._id;

      const orderPayload = {
        orderId: createdOrderId,
        shippingAddress,
        couponCode: couponApplied && couponCode ? couponCode.trim() : undefined,
        shippingCharge: effectiveShippingCharge,
        selectedCourierId: selectedCourier?.courierCompanyId,
      };

      if (directBuy && directProduct) {
        orderPayload.orderItems = [
          {
            product: directProduct._id,
            name: directProduct.name,
            qty: directProduct.qty,
            price: directProduct.price,
            image: directProduct.image,
          },
        ];
      }

      console.log("Selected Payment Method: Razorpay");
      console.log("Creating Razorpay Instance with payload:", orderPayload);

      const { data } = await api.post("/api/payment/create-order", orderPayload);

      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: "MPACT",
        description: "Order Payment",
        order_id: data.razorpayOrderId,

        handler: async function (response) {
          isCompletingOrderRef.current = true;

          try {
            const verifyPayload = {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderId: createdOrderId,
              shippingAddress,
              couponCode: couponApplied && couponCode ? couponCode.trim() : undefined,
              selectedCourierId: selectedCourier?.courierCompanyId,
            };

            if (directBuy && directProduct) {
              verifyPayload.orderItems = [
                {
                  product: directProduct._id,
                  name: directProduct.name,
                  qty: directProduct.qty,
                  price: directProduct.price,
                  image: directProduct.image,
                },
              ];
            }

            const { data: verifyData } = await api.post("/api/payment/verify", verifyPayload);
            const finalOrderId = verifyData.order?._id || createdOrderId;

            if (!directBuy) {
              await refreshCart();
            }
            navigate("/order-success", { state: { orderId: finalOrderId } });
          } catch (err) {
            console.error("Verification failed:", err);
            toast.error("Payment verification failed");
            setIsPayDisabled(false);
          }
        },

        modal: {
          ondismiss: function () {
            document.body.style.overflow = "auto";
            setShowCancelModal(true);
            setIsPayDisabled(false);
          },
        },

        theme: { color: "#facc15" },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (err) {
      console.error(err);
      setIsPayDisabled(false);
      toast.error(err.response?.data?.message || "Payment failed");
    }
  };

  /* ================= COD (UPFRONT COD FEE VIA RAZORPAY + BALANCE AT DELIVERY) ================= */
  const handleCOD = async () => {
    if (isCodDisabled) return;

    try {
      setIsCodDisabled(true);
      let createdOrderId = orderId || order?._id;

      const codFeePayload = {
        orderId: createdOrderId,
        shippingAddress,
        selectedCourierId: selectedCourier?.courierCompanyId,
      };

      if (directBuy && directProduct) {
        codFeePayload.orderItems = [
          {
            product: directProduct._id,
            name: directProduct.name,
            qty: directProduct.qty,
            price: directProduct.price,
            image: directProduct.image,
          },
        ];
      }

      if (couponApplied && couponCode) {
        codFeePayload.couponCode = couponCode.trim();
      }

      // 1. Ask backend to calculate authoritative COD fee & create Razorpay order for COD FEE ONLY
      const { data: codOrderData } = await api.post(
        "/api/payment/create-cod-fee-order",
        codFeePayload
      );

      createdOrderId = codOrderData.orderId || createdOrderId;
      const checkoutIntentId = codOrderData.checkoutIntentId || null;

      // 2. If configured COD fee is ₹0, confirm COD order directly without Razorpay
      if (!codOrderData.requiresUpfrontPayment) {
        if (createdOrderId) {
          await api.put("/api/orders/update-payment-method", {
            orderId: createdOrderId,
            paymentMethod: "COD",
          });
        } else {
          const { data } = await api.post("/api/orders", {
            ...codFeePayload,
            paymentMethod: "COD",
          });
          createdOrderId = data._id;
        }

        isCompletingOrderRef.current = true;
        if (!directBuy) {
          await refreshCart();
        }
        toast.success("Order placed successfully (Cash on Delivery)");
        navigate("/order-success", { state: { orderId: createdOrderId } });
        return;
      }

      // 3. Upfront COD fee (> 0): Launch Razorpay for COD FEE ONLY
      const options = {
        key: codOrderData.key,
        amount: codOrderData.amount,
        currency: codOrderData.currency || "INR",
        name: "MPACT",
        description: `Upfront COD Fee (₹${Number(codOrderData.codFee).toFixed(
          2
        )}) · Balance ₹${Number(codOrderData.deliveryBalance).toFixed(2)} at Delivery`,
        order_id: codOrderData.razorpayOrderId,

        handler: async function (response) {
          isCompletingOrderRef.current = true;
          try {
            const { data: verifyData } = await api.post(
              "/api/payment/verify-cod-fee",
              {
                checkoutIntentId,
                orderId: createdOrderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }
            );

            const finalOrderId = verifyData.order?._id || createdOrderId;
            if (!directBuy) {
              await refreshCart();
            }
            toast.success(
              `COD fee paid! ₹${Number(
                verifyData.order?.deliveryPayment?.balanceAmount ??
                  codOrderData.deliveryBalance
              ).toFixed(2)} payable at delivery.`
            );
            navigate("/order-success", { state: { orderId: finalOrderId } });
          } catch (verifyErr) {
            console.error("COD fee verification failed:", verifyErr);
            isCompletingOrderRef.current = false;
            setIsCodDisabled(false);
            toast.error(
              verifyErr.response?.data?.message ||
                "COD fee payment verification failed. Order was not confirmed."
            );
          }
        },

        modal: {
          ondismiss: async function () {
            document.body.style.overflow = "auto";
            try {
              await api.post("/api/payment/cod-fee-failed", {
                checkoutIntentId,
                orderId: createdOrderId,
                reason: "Customer cancelled upfront COD fee payment",
              });
            } catch (e) {
              console.error("Failed to record COD fee dismissal:", e);
            }
            setShowCancelModal(true);
            setIsCodDisabled(false);
            toast.error("COD fee payment was not completed. Your COD order was not confirmed.");
          },
        },

        prefill: {
          name: shippingAddress?.name || "",
          email: shippingAddress?.email || "",
          contact: shippingAddress?.phone || "",
        },

        theme: { color: "#facc15" },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", async function (resp) {
        try {
          await api.post("/api/payment/cod-fee-failed", {
            checkoutIntentId,
            orderId: createdOrderId,
            reason: resp?.error?.description || "COD fee payment failed",
          });
        } catch (e) {
          console.error("Failed to record COD fee failure:", e);
        }
        setIsCodDisabled(false);
        toast.error("COD fee payment failed. Order was not confirmed.");
      });
      razorpay.open();
    } catch (err) {
      console.error(err);
      setIsCodDisabled(false);
      toast.error(err.response?.data?.message || "Failed to initiate COD order");
    }
  };

  if (loading || !settingsLoaded) {
    return (
      <p style={{ color: "white", textAlign: "center", paddingTop: "40px" }}>
        Loading...
      </p>
    );
  }

  const onlineTotal = orderId
    ? Math.round((Number(finalAmount || 0) - Number(order?.codCharge || 0)) * 100) / 100
    : Number(finalAmount || 0);
  const codTotal = Math.round((onlineTotal + effectiveCodCharge) * 100) / 100;

  const subtotal =
    order?.subtotal ??
    (currentIsDirectBuy
      ? (Number(directProduct?.price || 0) * Number(directProduct?.qty || 1))
      : cartItems.reduce((sum, item) => sum + (item.price || item.product?.price || 0) * item.quantity, 0));

  /* ================= UI ================= */
  return (
    <>
      {/* Injected responsive CSS */}
      <style>{`
        .pay-page {
          min-height: 100vh;
          background: #1b1b1b;
          display: flex;
          justify-content: center;
          align-items: center;
          color: white;
          padding: 16px;
          box-sizing: border-box;
        }

        .pay-card {
          width: 100%;
          max-width: 420px;
          border: 2px solid #facc15;
          border-radius: 18px;
          padding: 28px 24px;
          box-sizing: border-box;
        }

        .pay-card h2 {
          margin: 0 0 20px 0;
          font-size: clamp(16px, 4vw, 20px);
          letter-spacing: 1px;
          color: #facc15;
        }

        .pay-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 14px;
          font-size: clamp(13px, 3.5vw, 15px);
          gap: 8px;
        }

        .pay-total {
          display: flex;
          justify-content: space-between;
          font-size: clamp(16px, 4.5vw, 20px);
          font-weight: bold;
          color: #facc15;
          margin-bottom: 12px;
          gap: 8px;
        }

        .pay-cod-total {
          display: flex;
          justify-content: space-between;
          font-size: clamp(13px, 3.5vw, 15px);
          color: #e5e5e5;
          margin-bottom: 18px;
          gap: 8px;
        }

        .pay-free-tag {
          color: #22c55e;
          font-weight: 600;
        }

        .pay-coupon-box {
          display: flex;
          gap: 8px;
          margin: 16px 0;
          flex-wrap: nowrap;
        }

        .pay-coupon-input {
          flex: 1;
          min-width: 0;
          padding: 10px 12px;
          border-radius: 8px;
          border: 1px solid #facc15;
          background: transparent;
          color: white;
          font-size: clamp(13px, 3.5vw, 15px);
          outline: none;
          box-sizing: border-box;
        }

        .pay-coupon-input::placeholder {
          color: #aaa;
          font-size: clamp(11px, 3vw, 14px);
        }

        .pay-coupon-btn {
          background: #facc15;
          border: none;
          border-radius: 8px;
          padding: 0 14px;
          cursor: pointer;
          font-weight: bold;
          color: black;
          font-size: clamp(12px, 3vw, 14px);
          white-space: nowrap;
          flex-shrink: 0;
          height: 42px;
        }

        .pay-coupon-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .pay-btn:disabled,
        .pay-cod-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .pay-error {
          color: #ef4444;
          font-size: clamp(12px, 3vw, 14px);
          margin-bottom: 10px;
        }

        .pay-discount-row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 14px;
          color: #22c55e;
          font-size: clamp(13px, 3.5vw, 15px);
        }

        .pay-btn {
          width: 100%;
          height: 48px;
          background: #facc15;
          border: none;
          border-radius: 12px;
          font-weight: bold;
          cursor: pointer;
          color: black;
          font-size: clamp(13px, 3.5vw, 15px);
          letter-spacing: 0.5px;
          transition: opacity 0.2s;
        }

        .pay-btn:hover {
          opacity: 0.9;
        }

        .pay-cod-btn {
          width: 100%;
          height: 48px;
          background: transparent;
          border: 2px solid #facc15;
          border-radius: 12px;
          font-weight: bold;
          cursor: pointer;
          color: #facc15;
          margin-top: 10px;
          font-size: clamp(13px, 3.5vw, 15px);
          letter-spacing: 0.5px;
          transition: background 0.2s, color 0.2s;
        }

        .pay-cod-btn:hover {
          background: rgba(250, 204, 21, 0.1);
        }

        hr.pay-divider {
          border: none;
          border-top: 1px solid #444;
          margin: 8px 0 16px 0;
        }

        /* Cancel Modal */
        .pay-modal-overlay {
          position: fixed;
          inset: 0;
          background-color: rgba(0, 0, 0, 0.65);
          display: flex;
          justify-content: center;
          align-items: center;
          z-index: 9999;
          padding: 16px;
          box-sizing: border-box;
        }

        .pay-modal {
          background: #1f1f1f;
          border: 2px solid #facc15;
          border-radius: 12px;
          padding: 28px 24px;
          width: 100%;
          max-width: 340px;
          text-align: center;
          color: white;
          box-sizing: border-box;
        }

        .pay-modal h3 {
          color: #facc15;
          margin: 0 0 10px 0;
          font-size: clamp(16px, 4vw, 19px);
        }

        .pay-modal p {
          font-size: clamp(13px, 3.5vw, 15px);
          color: #ccc;
          margin: 0;
        }

        .pay-modal-actions {
          display: flex;
          gap: 12px;
          margin-top: 20px;
          justify-content: center;
          flex-wrap: wrap;
        }

        .pay-modal-primary {
          background: #facc15;
          border: none;
          padding: 10px 20px;
          border-radius: 8px;
          font-weight: bold;
          cursor: pointer;
          color: black;
          font-size: clamp(13px, 3.5vw, 14px);
          flex: 1;
          min-width: 110px;
        }

        .pay-modal-secondary {
          background: transparent;
          border: 1px solid #facc15;
          color: #facc15;
          padding: 10px 20px;
          border-radius: 8px;
          cursor: pointer;
          font-size: clamp(13px, 3.5vw, 14px);
          flex: 1;
          min-width: 110px;
        }

        @media (max-width: 400px) {
          .pay-card {
            padding: 20px 16px;
            border-radius: 14px;
          }

          .pay-modal {
            padding: 22px 16px;
          }
        }
      `}</style>

      <div className="pay-page">
        <div className="pay-card">
          <h2>ORDER SUMMARY</h2>

          <div className="pay-row">
            <span>Subtotal</span>
            <span>₹{subtotal}</span>
          </div>

          {/* COUPON INPUT */}
          <div className="pay-coupon-box">
            <input
              type="text"
              placeholder="Enter coupon code"
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value);
                if (couponApplied) {
                  setCouponApplied(false);
                }
                if (couponError) {
                  setCouponError("");
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyCoupon();
                }
              }}
              className="pay-coupon-input"
              style={{ opacity: couponLoading ? 0.6 : 1 }}
            />
            <button
              type="button"
              className="pay-coupon-btn"
              onClick={applyCoupon}
              disabled={couponLoading}
            >
              {couponLoading ? "Applying..." : "Apply"}
            </button>
          </div>

          {couponError && <p className="pay-error">{couponError}</p>}

          {couponApplied && (
            <div className="pay-discount-row">
              <span>Coupon Discount</span>
              <span>-₹{Number(discount).toFixed(2)}</span>
            </div>
          )}

          <div className="pay-row">
            <span>Tax</span>
            <span>₹{taxAmount.toFixed(2)}</span>
          </div>

          {/* Live Shiprocket Courier Selection */}
          {!orderId && shippingRatesLoading && (
            <div
              style={{
                margin: "10px 0 14px",
                padding: "10px 12px",
                borderRadius: 10,
                background: "#262626",
                border: "1px solid #3f3f46",
                fontSize: 12,
                color: "#d1d5db",
              }}
            >
              Fetching live courier rates for {shippingAddress?.pincode}...
            </div>
          )}

          {!orderId && !shippingRatesLoading && !isPincodeServiceable && (
            <div
              style={{
                margin: "10px 0 14px",
                padding: "10px 12px",
                borderRadius: 10,
                background: "rgba(239,68,68,0.12)",
                border: "1px solid rgba(239,68,68,0.45)",
                fontSize: 12,
                color: "#f87171",
              }}
            >
              Delivery pincode {shippingAddress?.pincode} is not serviceable via Shiprocket.
            </div>
          )}

          {!orderId && rateSource === "shiprocket" && availableCouriers.length > 0 && (
            <div
              ref={courierDropdownRef}
              style={{ margin: "12px 0 16px", position: "relative", width: "100%" }}
            >
              <div
                style={{
                  display: "block",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#facc15",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  marginBottom: 8,
                }}
              >
                Select Delivery Partner (Live Rates)
              </div>

              {/* Custom responsive dropdown trigger — stays strictly within container width */}
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={courierDropdownOpen}
                onClick={() => setCourierDropdownOpen((prev) => !prev)}
                style={{
                  width: "100%",
                  maxWidth: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "11px 12px",
                  borderRadius: 10,
                  border: "1.5px solid #facc15",
                  background: "#232323",
                  color: "#ffffff",
                  textAlign: "left",
                  cursor: "pointer",
                  boxSizing: "border-box",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "#ffffff",
                      wordBreak: "break-word",
                      lineHeight: 1.3,
                    }}
                  >
                    {selectedCourier?.courierName || "Choose delivery partner"}
                  </div>
                  {selectedCourier && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#9ca3af",
                        marginTop: 2,
                        wordBreak: "break-word",
                      }}
                    >
                      {formatCourierEta(selectedCourier)}
                      {selectedCourier.mode ? ` · ${selectedCourier.mode}` : ""}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexShrink: 0,
                  }}
                >
                  {selectedCourier && (
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#facc15",
                        whiteSpace: "nowrap",
                      }}
                    >
                      ₹{Number(selectedCourier.freightCharge ?? selectedCourier.rate).toFixed(2)}
                    </span>
                  )}
                  <span
                    style={{
                      color: "#facc15",
                      fontSize: 12,
                      transform: courierDropdownOpen ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.2s ease",
                      display: "inline-block",
                    }}
                  >
                    ▼
                  </span>
                </div>
              </button>

              {/* Custom dropdown menu strictly bounded inside the card & viewport */}
              {courierDropdownOpen && (
                <div
                  role="listbox"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    left: 0,
                    right: 0,
                    width: "100%",
                    maxWidth: "100%",
                    zIndex: 50,
                    background: "#1c1c1c",
                    border: "1.5px solid #facc15",
                    borderRadius: 10,
                    boxShadow: "0 12px 28px rgba(0,0,0,0.65)",
                    overflow: "hidden",
                    boxSizing: "border-box",
                  }}
                >
                  {availableCouriers.map((courier, idx) => {
                    const isSelected =
                      Number(selectedCourier?.courierCompanyId) ===
                      Number(courier.courierCompanyId);
                    const price = Number(courier.freightCharge ?? courier.rate).toFixed(2);
                    const etaLabel = formatCourierEta(courier);
                    return (
                      <button
                        key={courier.courierCompanyId}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedCourier(courier);
                          setCourierDropdownOpen(false);
                        }}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "10px 12px",
                          background: isSelected
                            ? "rgba(250, 204, 21, 0.14)"
                            : "transparent",
                          border: "none",
                          borderBottom:
                            idx < availableCouriers.length - 1
                              ? "1px solid #2e2e2e"
                              : "none",
                          color: "#ffffff",
                          textAlign: "left",
                          cursor: "pointer",
                          boxSizing: "border-box",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: isSelected ? 700 : 600,
                              color: isSelected ? "#facc15" : "#ffffff",
                              wordBreak: "break-word",
                              lineHeight: 1.3,
                            }}
                          >
                            {courier.courierName}
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: "#9ca3af",
                              marginTop: 2,
                              wordBreak: "break-word",
                            }}
                          >
                            {etaLabel}
                            {courier.mode ? ` · ${courier.mode}` : ""}
                          </div>
                        </div>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: "#facc15",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          ₹{price}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedCourier && (
                <div
                  style={{
                    marginTop: 6,
                    fontSize: 11,
                    color: "#9ca3af",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <span>
                    {formatCourierEta(selectedCourier)
                      ? `${formatCourierEta(selectedCourier).replace(
                          "ETA:",
                          "ETA (Estimated Time of Arrival):"
                        )}`
                      : ""}
                    {selectedCourier.mode ? ` · ${selectedCourier.mode}` : ""}
                  </span>
                  <span style={{ color: "#facc15", fontWeight: 600 }}>
                    ₹{Number(selectedCourier.freightCharge ?? selectedCourier.rate).toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Shipping charge */}
          <div className="pay-row">
            <span>
              Shipping charge
              {rateSource === "shiprocket" && selectedCourier?.courierName
                ? ` (${selectedCourier.courierName})`
                : ""}
            </span>
            {effectiveShippingCharge > 0 ? (
              <span>₹{effectiveShippingCharge.toFixed(2)}</span>
            ) : (
              <span className="pay-free-tag">FREE</span>
            )}
          </div>

          {/* COD fee (shown when COD is enabled) */}
          {codEnabled && (
            <div className="pay-row">
              <span>
                Additional COD fee
                {storeSettings.codFeeType === "percentage" && Number(storeSettings.codPercentageFee) > 0
                  ? ` (${storeSettings.codPercentageFee}%)`
                  : ""}
              </span>
              {effectiveCodCharge > 0 ? (
                <span>₹{effectiveCodCharge.toFixed(2)}</span>
              ) : (
                <span className="pay-free-tag">FREE</span>
              )}
            </div>
          )}

          <hr className="pay-divider" />

          <div
            className="pay-total"
            style={{ marginBottom: codEnabled && effectiveCodCharge > 0 ? "10px" : "20px" }}
          >
            <span>Prepaid Total</span>
            <span>₹{onlineTotal.toFixed(2)}</span>
          </div>

          {codEnabled && effectiveCodCharge > 0 && (
            <div
              style={{
                background: "rgba(250, 204, 21, 0.08)",
                border: "1px solid rgba(250, 204, 21, 0.35)",
                borderRadius: 10,
                padding: "10px 12px",
                marginBottom: 16,
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#facc15", marginBottom: 4 }}>
                <span>Total Order Value (COD)</span>
                <span>₹{codTotal.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#e5e7eb" }}>
                <span>Pay Now via Razorpay (COD Fee)</span>
                <strong>₹{effectiveCodCharge.toFixed(2)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#cbd5e1" }}>
                <span>Remaining Payable at Delivery</span>
                <strong>₹{onlineTotal.toFixed(2)}</strong>
              </div>
            </div>
          )}

          <button className="pay-btn" onClick={handlePay} disabled={isPayDisabled}>
            PROCEED TO PAY (₹{onlineTotal.toFixed(2)})
          </button>

          {codEnabled && (
            <button className="pay-cod-btn" onClick={handleCOD} disabled={isCodDisabled}>
              {effectiveCodCharge > 0
                ? `COD · PAY ₹${effectiveCodCharge.toFixed(2)} FEE NOW`
                : "CASH ON DELIVERY"}
            </button>
          )}
        </div>

        {/* CANCEL MODAL */}
        {showCancelModal && (
          <div className="pay-modal-overlay">
            <div className="pay-modal">
              <h3>Payment Cancelled</h3>
              <p>You cancelled the payment. What would you like to do?</p>

              <div className="pay-modal-actions">
                <button
                  className="pay-modal-primary"
                  onClick={() => navigate(currentIsDirectBuy ? "/" : "/cart")}
                >
                  {currentIsDirectBuy ? "Go Home" : "Go to Cart"}
                </button>
                <button
                  className="pay-modal-secondary"
                  onClick={() => setShowCancelModal(false)}
                >
                  Stay here
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Pay;