// import mongoose from "mongoose";

// const userSchema = new mongoose.Schema(
//   {
//     name: {
//       type: String,
//       required: true
//     },

//     //   name: {
//     //   type: String,
//     //   required: function () {
//     //     return !!this.email;
//     //   }
//     // },

//     email: {
//       type: String,
//       unique: true,
//       sparse: true,
//       required: true
//     },

//     phone: {
//       type: String,
//       unique: true,
//       sparse: true,
//       trim: true,
//       required: true
//     },

//     address: {
//       type: String,
//       default: ""
//     },

//     profileImage: {
//       url: { type: String, default: "" },
//       public_id: { type: String, default: "" }
//     },


//     password: {
//       type: String,
//       select: false
//     },

//     isEmailVerified: {
//       type: Boolean,
//       default: false
//     },

//     isPhoneVerified: {
//       type: Boolean,
//       default: false
//     },

//     otp: String,
//     otpExpiry: Date,

//     role: {
//       type: String,
//       enum: ["customer", "admin"]
//     },
//     wishlist: [
//       {
//         type: mongoose.Schema.Types.ObjectId,
//         ref: "Product"
//       }
//     ]

//   },
//   { timestamps: true }
// );

// export default mongoose.model("User", userSchema);


import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true
    },

    //   name: {
    //   type: String,
    //   required: function () {
    //     return !!this.email;
    //   }
    // },

    email: {
      type: String,
      unique: true,
      sparse: true,
      required: false,
      trim: true
    },

    phone: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      required: true
    },

    address: {
      type: String,
      default: ""
    },

    profileImage: {
      url: { type: String, default: "" },
      public_id: { type: String, default: "" }
    },


    password: {
      type: String,
      select: false
    },

    isEmailVerified: {
      type: Boolean,
      default: false
    },

    isPhoneVerified: {
      type: Boolean,
      default: false
    },

    otp: String,
    otpExpiry: Date,

    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer"
    },
    authMethod: {
      type: String,
      enum: ["whatsapp_otp", "password", "google"],
      default: "whatsapp_otp"
    },
    tokenVersion: {
      type: Number,
      default: 0
    },
    
    otp: {
      type: String,
      select: false
    },

    otpExpiry: Date,

    otpAttempts: {
      type: Number,
      default: 0
    },

    otpResendAfter: Date,

    isBanned: {
      type: Boolean,
      default: false
    },
    banReason: {
      type: String,
      default: ""
    },
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: {
      type: Date,
      default: null
    },
    deleteOtp: {
      type: String,
      select: false
    },
    deleteOtpExpiry: {
      type: Date,
      default: null
    },
    deleteOtpAttempts: {
      type: Number,
      default: 0
    },
    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product"
      }
    ]

  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);

