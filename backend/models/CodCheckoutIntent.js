import mongoose from "mongoose";

/**
 * Temporary checkout intent for COD orders requiring an upfront COD fee via Razorpay.
 * An actual `Order` document is ONLY created after the Razorpay COD fee payment
 * is verified (via /api/payment/verify-cod-fee or Razorpay webhook).
 *
 * Abandoned or failed attempts expire automatically and never pollute Admin Orders.
 */
const codCheckoutIntentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    orderItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        name: String,
        quantity: Number,
        price: Number,
        image: String,
      },
    ],
    shippingAddress: {
      name: String,
      email: String,
      address: String,
      address2: String,
      landmark: String,
      city: String,
      state: String,
      pincode: String,
      country: { type: String, default: "India" },
      phone: String,
    },
    orderType: {
      type: String,
      enum: ["cart", "direct"],
      default: "cart",
    },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    appliedCoupon: {
      code: String,
      discount: Number,
    },
    couponApplied: { type: Boolean, default: false },
    taxAmount: { type: Number, required: true },
    shippingCharge: { type: Number, default: 0 },
    codCharge: { type: Number, required: true },
    codFeeType: {
      type: String,
      enum: ["fixed", "percentage"],
      default: "fixed",
    },
    codFeeConfigSnapshot: {
      feeType: { type: String, enum: ["fixed", "percentage"] },
      fixedAmount: { type: Number, default: 0 },
      percentage: { type: Number, default: 0 },
      calculationBase: { type: Number, default: 0 },
      capturedAt: { type: Date, default: Date.now },
    },
    totalAmount: { type: Number, required: true },
    deliveryBalance: { type: Number, required: true },
    shiprocket: {
      selectedCourierId: { type: Number, default: null },
      courierCompanyId: { type: Number, default: null },
      courierName: { type: String, default: null },
      estimatedDeliveryDate: { type: String, default: null },
      rateSource: { type: String, enum: ["shiprocket", "flat"], default: "flat" },
    },
    razorpayOrderId: {
      type: String,
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "processing", "confirmed", "failed"],
      default: "pending",
    },
    failureReason: { type: String, default: null },
    createdOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },
  },
  { timestamps: true }
);

// Automatically clean up old checkout intents after 7 days
codCheckoutIntentSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default mongoose.model("CodCheckoutIntent", codCheckoutIntentSchema);
