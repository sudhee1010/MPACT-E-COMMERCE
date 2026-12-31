import { useEffect, useState } from "react";
import api from "../api/axios";
import { fetchCheckoutShippingRates } from "../api/shiprocketApi";

/**
 * Dynamically resolves shipping charge estimate for Cart and SideCart:
 * - Guest (!user): does NOT show a hardcoded amount; informs customer "Shipping charges apply".
 * - Authenticated user WITH saved address: checks dynamic delivery rate for their default address PIN code.
 * - Authenticated user WITHOUT saved address: informs customer "Shipping charges apply".
 */
export function useCartShippingEstimate({ user, cartItems, enabled = true }) {
  const [state, setState] = useState({
    status: "guest", // "guest" | "no_address" | "loading" | "calculated"
    shippingCharge: null,
    pincode: null,
    courierName: null,
  });

  // Stable signature of cart item IDs + quantities so rate updates whenever cart changes
  const cartSignature = (cartItems || [])
    .map((item) => `${item.product?._id || item.productId || item.product}:${item.quantity || 1}`)
    .join("|");

  useEffect(() => {
    if (!enabled || !cartItems || cartItems.length === 0) {
      setState({
        status: user ? "no_address" : "guest",
        shippingCharge: null,
        pincode: null,
        courierName: null,
      });
      return;
    }

    if (!user) {
      setState({
        status: "guest",
        shippingCharge: null,
        pincode: null,
        courierName: null,
      });
      return;
    }

    let cancelled = false;

    const loadEstimate = async () => {
      try {
        setState((prev) => ({ ...prev, status: "loading" }));

        const addrRes = await api.get("/api/address");
        const addresses = Array.isArray(addrRes.data?.addresses)
          ? addrRes.data.addresses
          : [];

        const primaryAddr = addresses.find((a) => a.isDefault) || addresses[0];
        const pincode = String(primaryAddr?.pincode || "").trim();

        if (!/^\d{6}$/.test(pincode)) {
          if (!cancelled) {
            setState({
              status: "no_address",
              shippingCharge: null,
              pincode: null,
              courierName: null,
            });
          }
          return;
        }

        const { data } = await fetchCheckoutShippingRates({
          pincode,
          paymentMethod: "Razorpay",
        });

        const couriers = Array.isArray(data?.couriers) ? data.couriers : [];
        const lowestCourier =
          couriers.length > 0
            ? [...couriers].sort(
                (a, b) =>
                  Number(a.freightCharge ?? a.rate ?? 0) -
                  Number(b.freightCharge ?? b.rate ?? 0)
              )[0]
            : data?.selectedCourier || null;

        const lowestCharge =
          data?.rateSource === "shiprocket" && lowestCourier
            ? Math.max(Number(lowestCourier.freightCharge ?? lowestCourier.rate ?? 0), 0)
            : Math.max(Number(data?.shippingCharge ?? 0), 0);

        if (!cancelled) {
          setState({
            status: "calculated",
            shippingCharge: lowestCharge,
            pincode,
            courierName: lowestCourier?.courierName || null,
          });
        }
      } catch {
        if (!cancelled) {
          setState({
            status: "no_address",
            shippingCharge: null,
            pincode: null,
            courierName: null,
          });
        }
      }
    };

    loadEstimate();
    return () => {
      cancelled = true;
    };
  }, [user?._id, cartSignature, enabled]);

  return state;
}
