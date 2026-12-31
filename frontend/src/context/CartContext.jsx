import { createContext, useContext, useState, useEffect, useRef } from "react";
import {
  getCartApi,
  addToCartApi,
  clearCartCouponApi,
  mergeGuestCartApi,
} from "../api/cartApi";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";

const CartContext = createContext();

const readGuestCart = () => {
  try {
    return JSON.parse(localStorage.getItem("guestCart")) || [];
  } catch {
    return [];
  }
};

const writeGuestCart = (items) => {
  localStorage.setItem("guestCart", JSON.stringify(items));
  window.dispatchEvent(new Event("guestCartUpdated"));
};

const computeGuestMeta = (items) => {
  const totalPrice = items.reduce(
    (sum, i) => sum + Number(i.price ?? i.product?.price ?? 0) * Number(i.quantity || 0),
    0
  );
  const taxAmount = Math.round(totalPrice * 0.05 * 100) / 100;
  return {
    totalPrice,
    taxAmount,
    totalWithTax: Math.round((totalPrice + taxAmount) * 100) / 100,
    appliedCoupon: null,
  };
};

export const CartProvider = ({ children }) => {
  const { user } = useAuth();
  const mergingRef = useRef(false);

  const [cartItems, setCartItems] = useState([]);
  const [openSideCart, setOpenSideCart] = useState(false);

  const [cartMeta, setCartMeta] = useState({
    totalPrice: 0,
    taxAmount: 0,
    totalWithTax: 0,
    appliedCoupon: null,
  });

  const clearCouponInCart = async () => {
    try {
      if (user) {
        await clearCartCouponApi();
      }
    } catch (error) {
      console.log("Clear coupon error", error);
    } finally {
      setCartMeta((prev) => ({
        ...prev,
        appliedCoupon: null,
      }));
    }
  };

  /* =====================================================
     LOAD CART (GUEST OR LOGGED USER)
  ===================================================== */
  const refreshCart = async () => {
    try {
      if (!user) {
        const guestCart = readGuestCart();
        if (guestCart.length === 0) {
          setCartItems([]);
          setCartMeta(computeGuestMeta([]));
          return;
        }

        const results = await Promise.allSettled(
          guestCart.map(async (item) => {
            const res = await api.get(`/api/products/${item.productId}`);
            const prod = res.data;
            return {
              product: prod,
              price: prod.price ?? item.price ?? 0,
              originalPrice: prod.originalPrice ?? prod.price ?? item.originalPrice ?? 0,
              quantity: item.quantity,
            };
          })
        );

        const validItems = results
          .filter((r) => r.status === "fulfilled" && r.value?.product)
          .map((r) => r.value);

        setCartItems(validItems);
        setCartMeta(computeGuestMeta(validItems));
        return;
      }

      const res = await getCartApi();
      const safeItems = (res.data.items || []).filter((item) => item && item.product);
      setCartItems(safeItems);
      setCartMeta({
        totalPrice: res.data.totalPrice || 0,
        taxAmount: res.data.taxAmount || 0,
        totalWithTax: res.data.totalWithTax || 0,
        appliedCoupon: res.data.appliedCoupon || null,
      });
    } catch (err) {
      if (err.response?.status !== 401) {
        console.log("Refresh cart error", err.message);
      }
    }
  };

  /* =====================================================
     ATOMIC GUEST CART MERGE AFTER OTP AUTHENTICATION
  ===================================================== */
  const mergeGuestCart = async () => {
    if (!user || mergingRef.current) return null;

    const guestCart = readGuestCart();
    if (guestCart.length === 0) return null;

    mergingRef.current = true;
    try {
      const payload = guestCart.map((item) => ({
        productId: item.productId || item.product?._id,
        quantity: item.quantity || 1,
      }));
      const res = await mergeGuestCartApi(payload);
      localStorage.removeItem("guestCart");
      window.dispatchEvent(new Event("guestCartUpdated"));

      const safeItems = (res.data.items || []).filter((item) => item && item.product);
      setCartItems(safeItems);
      setCartMeta({
        totalPrice: res.data.totalPrice || 0,
        taxAmount: res.data.taxAmount || 0,
        totalWithTax: res.data.totalWithTax || 0,
        appliedCoupon: res.data.appliedCoupon || null,
      });
      return res.data;
    } catch (error) {
      console.log("Guest cart merge error", error);
      return null;
    } finally {
      mergingRef.current = false;
    }
  };

  /* =====================================================
     SYNC GUEST CART MUTATIONS FROM ANY COMPONENT
  ===================================================== */
  const updateGuestQty = (productId, newQuantity) => {
    const guestCart = readGuestCart();
    let updated;
    if (newQuantity < 1) {
      updated = guestCart.filter((i) => i.productId !== productId);
    } else {
      updated = guestCart.map((i) =>
        i.productId === productId ? { ...i, quantity: newQuantity } : i
      );
    }
    writeGuestCart(updated);
    const nextItems = updated.map((i) => ({
      product: i.product || { _id: i.productId },
      price: i.price ?? i.product?.price ?? 0,
      originalPrice: i.originalPrice ?? i.product?.originalPrice ?? i.price ?? 0,
      quantity: i.quantity,
    }));
    setCartItems(nextItems);
    setCartMeta(computeGuestMeta(nextItems));
  };

  const removeGuestItem = (productId) => {
    updateGuestQty(productId, 0);
  };

  useEffect(() => {
    if (!user) {
      setOpenSideCart(false);
      refreshCart();
    } else {
      // Merge guest cart first if present, otherwise refresh logged-in cart
      const guestCart = readGuestCart();
      if (guestCart.length > 0) {
        mergeGuestCart();
      } else {
        refreshCart();
      }
    }
  }, [user?._id]);

  // Listen to same-tab guestCartUpdated events (e.g. SideCart updates)
  useEffect(() => {
    if (user) return;
    const syncGuest = () => {
      const guestCart = readGuestCart();
      const nextItems = guestCart.map((i) => ({
        product: i.product || { _id: i.productId },
        price: i.price ?? i.product?.price ?? 0,
        originalPrice: i.originalPrice ?? i.product?.originalPrice ?? i.price ?? 0,
        quantity: i.quantity,
      }));
      setCartItems(nextItems);
      setCartMeta(computeGuestMeta(nextItems));
    };
    window.addEventListener("guestCartUpdated", syncGuest);
    return () => window.removeEventListener("guestCartUpdated", syncGuest);
  }, [user]);

  /* =====================================================
     FAST OPTIMISTIC ADD TO CART
  ===================================================== */
  const addToCart = async (product, quantity = 1) => {
    setOpenSideCart(true);

    const productId = typeof product === "object" ? product._id : product;
    const prodObj = typeof product === "object" ? product : { _id: productId };

    if (!user) {
      const guestCart = readGuestCart();
      const existingIndex = guestCart.findIndex((i) => i.productId === productId);
      let updated;
      if (existingIndex > -1) {
        updated = guestCart.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      } else {
        updated = [
          ...guestCart,
          {
            productId,
            product: prodObj,
            price: prodObj.price || 0,
            originalPrice: prodObj.originalPrice || prodObj.price || 0,
            quantity,
          },
        ];
      }
      writeGuestCart(updated);
      const nextItems = updated.map((i) => ({
        product: i.product || { _id: i.productId },
        price: i.price || 0,
        originalPrice: i.originalPrice || i.price || 0,
        quantity: i.quantity,
      }));
      setCartItems(nextItems);
      setCartMeta(computeGuestMeta(nextItems));
      return;
    }

    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (i) => (i.product?._id || i.product) === productId
      );
      if (existingIndex > -1) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          product: prodObj,
          price: prodObj.price || 0,
          originalPrice: prodObj.originalPrice || prodObj.price || 0,
          quantity,
        },
      ];
    });

    try {
      const res = await addToCartApi(productId, quantity);
      if (res.data && res.data.items) {
        const safeItems = res.data.items.filter((item) => item && item.product);
        setCartItems(safeItems);
        setCartMeta({
          totalPrice: res.data.totalPrice || 0,
          taxAmount: res.data.taxAmount || 0,
          totalWithTax: res.data.totalWithTax || 0,
          appliedCoupon: res.data.appliedCoupon || null,
        });
      }
    } catch (error) {
      console.warn("Background cart sync failed:", error);
      refreshCart();
    }
  };

  const cartCount = cartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <CartContext.Provider
      value={{
        cartItems,
        setCartItems,
        cartCount,
        refreshCart,
        mergeGuestCart,
        updateGuestQty,
        removeGuestItem,
        addToCart,
        openSideCart,
        setOpenSideCart,
        cartMeta,
        setCartMeta,
        clearCouponInCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
