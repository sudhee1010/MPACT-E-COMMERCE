import api from "./axios";

export const checkPincodeServiceability = (params) =>
  api.get("/api/shiprocket/serviceability", { params });

export const fetchCheckoutShippingRates = (payload) =>
  api.post("/api/shiprocket/checkout-rates", payload);

export const trackOrderLive = (orderId) =>
  api.get(`/api/shiprocket/track/${orderId}`);

export const getAdminShiprocketStatus = () =>
  api.get("/api/shiprocket/admin/status");

export const adminPushOrderToShiprocket = (orderId) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/create`);

export const adminFetchOrderCouriers = (orderId) =>
  api.get(`/api/shiprocket/admin/orders/${orderId}/couriers`);

export const adminAssignOrderAwb = (orderId, payload = {}) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/assign-awb`, payload);

export const adminScheduleOrderPickup = (orderId) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/pickup`);

export const adminGenerateOrderLabel = (orderId) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/label`);

export const adminGenerateOrderManifest = (orderId) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/manifest`);

export const adminCancelOrderShipment = (orderId) =>
  api.post(`/api/shiprocket/admin/orders/${orderId}/cancel`);
