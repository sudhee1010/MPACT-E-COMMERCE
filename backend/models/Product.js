import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      required: false
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },

    images: [
      {
        url: String,
        public_id: String
      }
    ],
    highlights: [String],


    // 🔹 PRICING (IMPORTANT)
    originalPrice: {
      type: Number,
      required: true
    },

    price: {
      type: Number,
      required: true
    },

    discountPercent: {
      type: Number,
      default: 0
    },

    // 🔹 RATING & REVIEWS
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    numReviews: {
      type: Number,
      default: 0
    }
    ,
    isActive: {
      type: Boolean,
      default: true
    },
    countInStock: {
      type: Number,
      default: 0
    },

    // 🔹 SHIPPING / SHIPROCKET METADATA
    // Left null/undefined when unspecified so Shiprocket falls back to StoreSettings defaults
    sku: {
      type: String,
      trim: true
    },
    weight: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || v === undefined || (Number.isFinite(v) && v >= 0.05),
        message: "Product weight must be at least 0.05 kg"
      }
    },
    dimensions: {
      length: {
        type: Number,
        default: null,
        validate: {
          validator: (v) => v === null || v === undefined || (Number.isFinite(v) && v >= 1),
          message: "Product length must be at least 1 cm"
        }
      },
      breadth: {
        type: Number,
        default: null,
        validate: {
          validator: (v) => v === null || v === undefined || (Number.isFinite(v) && v >= 1),
          message: "Product breadth must be at least 1 cm"
        }
      },
      height: {
        type: Number,
        default: null,
        validate: {
          validator: (v) => v === null || v === undefined || (Number.isFinite(v) && v >= 1),
          message: "Product height must be at least 1 cm"
        }
      }
    }

  },
  { timestamps: true }
);

export default mongoose.model("Product", productSchema);
