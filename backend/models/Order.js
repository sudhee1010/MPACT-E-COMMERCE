import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      default: function () {
        return this._id ? this._id.toString().slice(-6).toUpperCase() : undefined;
      }
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    orderItems: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true
        },
        name: String,
        quantity: Number,
        price: Number,
        image: String
      }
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
      phone: String
    },

    paymentMethod: {
      type: String,
      default: "COD"
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "partially_paid", "paid", "failed", "cancelled", "refunded", "expired"],
      default: "pending"
    },

    paymentResult: {
      razorpayOrderId: String,
      razorpayPaymentId: String,
      razorpaySignature: String
    },

    orderStatus: {
      type: String,
      enum: ["initiated", "placed", "packed", "shipped", "delivered", "cancelled", "return_requested", "returned"],
      default: "initiated"
    },


    orderType: {
      type: String,
      enum: ["cart", "direct"],
      default: "cart"
    },

    cancelledBy: {
      type: String,
      enum: ["user", "system"],
      default: null
    },

    isStockReduced: {
      type: Boolean,
      default: false
    },


    returnReason: {
      type: String,
      default: null
    },

    returnApproved: {
      type: Boolean,
      default: false
    },

    returnRejected: {
      type: Boolean,
      default: false
    },

    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product"
    },



    /* ================== COUPON FIELDS (ADDED) ================== */

    subtotal: {
      type: Number,
      default: 0
    },

    discount: {
      type: Number,
      default: 0
    },

    appliedCoupon: {
      code: String,
      discount: Number
    },

    couponApplied: {
      type: Boolean,
      default: false
    },

    /* =========================================================== */

    taxAmount: {
      type: Number,
      required: true
    },

    shippingCharge: {
      type: Number,
      default: 0
    },

    codCharge: {
      type: Number,
      default: 0
    },

    codFeeType: {
      type: String,
      enum: ["fixed", "percentage", null],
      default: null
    },

    codFeeConfigSnapshot: {
      feeType: {
        type: String,
        enum: ["fixed", "percentage", null],
        default: null
      },
      fixedAmount: { type: Number, default: 0 },
      percentage: { type: Number, default: 0 },
      calculationBase: { type: Number, default: 0 },
      capturedAt: { type: Date, default: null }
    },

    codFeePayment: {
      amount: { type: Number, default: 0 },
      paidAmount: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ["not_required", "pending", "paid", "failed", "refunded"],
        default: "not_required"
      },
      razorpayOrderId: { type: String, default: null },
      razorpayPaymentId: { type: String, default: null },
      razorpaySignature: { type: String, default: null },
      verifiedAt: { type: Date, default: null },
      webhookProcessedAt: { type: Date, default: null },
      webhookEventId: { type: String, default: null }
    },

    deliveryPayment: {
      balanceAmount: { type: Number, default: 0 },
      collectedAmount: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ["not_applicable", "pending", "collected", "cancelled"],
        default: "not_applicable"
      },
      collectedAt: { type: Date, default: null },
      collectedBy: { type: String, default: null },
      reference: { type: String, default: null }
    },

    totalAmount: {
      type: Number,
      required: true
    },

    deliveredAt: Date,
    returnedAt: Date,

    isReturned: {
      type: Boolean,
      default: false
    },

    /* ================== SHIPROCKET FULFILLMENT ================== */
    shiprocket: {
      shiprocketOrderId: { type: Number, default: null },
      shipmentId: { type: Number, default: null },
      channelOrderId: { type: String, default: null },
      awbCode: { type: String, default: null },
      courierCompanyId: { type: Number, default: null },
      courierName: { type: String, default: null },
      selectedCourierId: { type: Number, default: null },
      estimatedDeliveryDate: { type: String, default: null },
      rateSource: {
        type: String,
        enum: ["shiprocket", "flat"],
        default: "flat"
      },
      status: { type: String, default: null },
      statusCode: { type: Number, default: null },
      trackingUrl: { type: String, default: null },
      labelUrl: { type: String, default: null },
      manifestUrl: { type: String, default: null },
      pickupScheduledDate: { type: String, default: null },
      pickupTokenNumber: { type: String, default: null },
      lastError: { type: String, default: null },
      lastSyncedAt: { type: Date, default: null },
      trackingHistory: [
        {
          status: String,
          activity: String,
          location: String,
          date: String
        }
      ]
    }
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);
