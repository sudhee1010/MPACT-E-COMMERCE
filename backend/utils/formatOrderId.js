export const formatOrderNumber = (orderOrId) => {
  if (!orderOrId) return "";
  if (typeof orderOrId === "object") {
    if (orderOrId.orderNumber) {
      return String(orderOrId.orderNumber).toUpperCase();
    }
    const rawId = orderOrId._id || orderOrId.id || "";
    return String(rawId).slice(-6).toUpperCase();
  }
  return String(orderOrId).slice(-6).toUpperCase();
};
