import User from "../models/User.js";
import bcrypt from "bcryptjs";
import generateToken from "../utils/generateToken.js";
import { generateOTP } from "../utils/sendOTP.js";
import sendEmail from "../utils/sendEmail.js";
import { verifyGoogleToken } from "../utils/googleVerify.js";
import { deleteFromCloudflare } from "../config/cloudflare.js";
import { generateSecureOTP } from "../utils/otpHelper.js";
import { formatPhoneNumber } from "../utils/formatPhoneNumber.js";
import { sendWhatsappOTP } from "../utils/sendWhatsappOTP.js";
import { clearSessionCookie, normalizeIndianPhone } from "./whatsappAuthController.js";
/* ===========================
   EMAIL REGISTER LOGIN
=========================== */


// export const registerUser = async (req, res) => {
//   try {
//     const { name, email, password, phone } = req.body;

//     let user = await User.findOne({ email });

//     const otp = generateOTP();

//     /* USER ALREADY EXISTS */

//     if (user) {

//       // If already verified → block signup
//       if (user.isEmailVerified) {
//         return res.status(400).json({ message: "User already exists" });
//       }

//       // If NOT verified → update OTP and resend
//       user.otp = otp.toString();
//       user.otpExpiry = Date.now() + 10 * 60 * 1000;
//       await user.save();

//       await sendEmail({
//         to: email,
//         subject: "Your OTP Code",
//         text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
//       });

//       return res.json({
//         message: "User already registered but not verified. OTP resent.",
//       });
//     }

//     /* NEW USER */

//     const hashedPassword = await bcrypt.hash(password, 10);

//     user = await User.create({
//       name,
//       email,
//       password: hashedPassword,
//       phone,
//       isEmailVerified: false,
//       role: "customer",
//       otp: otp.toString(),
//       otpExpiry: Date.now() + 10 * 60 * 1000,
//     });

//     await sendEmail({
//       to: email,
//       subject: "Your OTP Code",
//       text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
//     });

//     res.status(201).json({
//       message: "Registered successfully. OTP sent to email.",
//     });

//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
const formattedPhone = formatPhoneNumber(phone);
    let user = await User.findOne({ email });

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    if (user) {
      if (user.isEmailVerified) {
        return res.status(400).json({ message: "User already exists" });
      }

      user.otp = hashedOTP;
      user.otpExpiry = Date.now() + 10 * 60 * 1000;
      await user.save();

      // await sendEmail({
      //   to: email,
      //   subject: "Your OTP Code",
      //   text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
      // });
await sendWhatsappOTP({
  phone: formattedPhone,
  otp,
});
      return res.json({
        message: "User already registered but not verified. OTP resent.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    user = await User.create({
      name,
      email,
      password: hashedPassword,
       phone: formattedPhone,
      isEmailVerified: false,
      role: "customer",
      otp: hashedOTP,
      otpExpiry: Date.now() + 10 * 60 * 1000,
    });

    // await sendEmail({
    //   to: email,
    //   subject: "Your OTP Code",
    //   text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    // });
    await sendWhatsappOTP({
     phone: formattedPhone,
    otp,
});

    res.status(201).json({
      message: "Registered successfully. OTP sent to email.",
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};


/* ===========================
   EMAIL REGISTER ADMIN
=========================== */
export const registerAdmin = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      isEmailVerified: true,
      role: "admin",
    });

    res.status(201).json({
      message: "Admin registered",
      user,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===========================
   EMAIL LOGIN
*/
//       return res.status(401).json({ message: "Invalid credentials" });
//     }

//     // 🚫 BLOCK BANNED USER
//     if (user.isBanned) {
//       return res.status(403).json({
//         message: "Your account has been banned",
//         reason: user.banReason || "No reason provided",
//       });
//     }

//     // ❌ EMAIL NOT VERIFIED
//     if (!user.isEmailVerified) {
//       return res.status(403).json({ message: "Email not verified" });
//     }

//     const match = await bcrypt.compare(password, user.password);
//     if (!match) {
//       return res.status(401).json({ message: "Invalid credentials" });
//     }

//     const token = generateToken(user._id);

//     // ✅ SET COOKIE
//     res.cookie("token", token, {
//       httpOnly: true,
//       // secure: process.env.NODE_ENV === "production",
//       // sameSite: "strict",
//       // sameSite: "none",
//       sameSite: "lax",
//       secure: true,
//       maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
//     });

//     // ✅ SEND SAFE USER DATA ONLY
//     res.json({
//       message: "Login successful",
//       user: {
//         _id: user._id,
//         name: user.name,
//         email: user.email,
//         role: user.role,
//         isBanned: user.isBanned,
//       },
//     });
//   } catch (error) {
//     res.status(500).json({ message: "Login failed" });
//   }
// };


export const loginUser = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ message: "WhatsApp number and password are required" });
    }

    const rawPhone = phone.toString().trim();
    const digits = rawPhone.replace(/\D/g, "");

    if (!digits) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const candidates = new Set([rawPhone, digits, formatPhoneNumber(digits)]);

    if (digits.length === 10) {
      candidates.add(`91${digits}`);
      candidates.add(`+91${digits}`);
    } else if (digits.length === 12 && digits.startsWith("91")) {
      const last10 = digits.slice(2);
      candidates.add(last10);
      candidates.add(`+${digits}`);
    } else if (digits.length === 11 && digits.startsWith("0")) {
      const last10 = digits.slice(1);
      candidates.add(last10);
      candidates.add(`91${last10}`);
      candidates.add(`+91${last10}`);
    }

    const phoneCandidates = Array.from(candidates).filter(Boolean);
    const user = await User.findOne({ phone: { $in: phoneCandidates } }).select("+password");

    if (!user || !user.password || user.isDeleted) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (user.isBanned) {
      return res.status(403).json({
        message: "Your account has been banned",
        reason: user.banReason || "No reason provided",
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({ message: "WhatsApp number not verified" });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user._id);

    res.json({
      message: "Login successful",
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isBanned: user.isBanned,
      },
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Login failed" });
  }
};

/* ===========================
   SEND EMAIL OTP
=========================== */


// export const sendOTP = async (req, res) => {
//   try {
//     const { email } = req.body;

//     const user = await User.findOne({ email });

//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     // ❌ prevent sending OTP if already verified
//     if (user.isEmailVerified) {
//       return res.status(400).json({ message: "Email already verified" });
//     }

//     // generate OTP
//     const otp = generateOTP();

//     // 🔐 hash OTP before saving
//     const hashedOTP = await bcrypt.hash(otp, 10);

//     user.otp = hashedOTP;
//     user.otpExpiry = Date.now() + 10 * 60 * 1000; // 10 minutes
//     await user.save();

//     // send email
//     await sendEmail({
//       to: email,
//       subject: "MPACT Email Verification OTP",
//       text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
//     });

//     res.json({ message: "OTP sent successfully" });

//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: "Failed to send OTP" });
//   }
// };


export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ message: "Email already verified" });
    }

    if (user.otpExpiry && user.otpExpiry > Date.now() - 60000) {
      return res.status(429).json({
        message: "Please wait before requesting another OTP"
      });
    }

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    user.otp = hashedOTP;
    user.otpExpiry = Date.now() + 10 * 60 * 1000;
    await user.save();

    await sendEmail({
      to: email,
      subject: "MPACT Email Verification OTP",
      text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    });

    res.json({ message: "OTP sent successfully" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Failed to send OTP" });
  }
};

/* ===========================
   VERIFY EMAIL OTP
=========================== */

// export const verifyOTP = async (req, res) => {
//   try {

//     const { email, otp } = req.body;

//     const user = await User.findOne({ email }).select("+otp");

//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     if (!user.otp || user.otpExpiry < Date.now()) {
//       return res.status(400).json({ message: "OTP expired" });
//     }

//     // ✅ compare hashed OTP
//     const isMatch = await bcrypt.compare(otp, user.otp);

//     if (!isMatch) {
//       return res.status(400).json({ message: "Invalid OTP" });
//     }

//     user.isEmailVerified = true;
//     user.otp = null;
//     user.otpExpiry = null;

//     await user.save();

//     const token = generateToken(user._id);

//     res.cookie("token", token, {
//       httpOnly: true,
//       sameSite: "lax",
//       secure: true,
//       maxAge: 7 * 24 * 60 * 60 * 1000,
//     });

//     res.json({
//       message: "Email verified successfully",
//       user
//     });

//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };


export const verifyOTP = async (req, res) => {
  try {

    const { email, otp } = req.body;

    const user = await User.findOne({ email }).select("+otp");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user.otp || user.otpExpiry < Date.now()) {
      return res.status(400).json({ message: "OTP expired" });
    }

    const isMatch = await bcrypt.compare(otp, user.otp);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    user.isEmailVerified = true;
    user.otp = null;
    user.otpExpiry = null;

    await user.save();

    const token = generateToken(user._id);


    res.json({
      message: "verification successfull",
      user,
      token,
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

/* ===========================
   FORGOT PASSWORD
=========================== */
// export const forgotPassword = async (req, res) => {
//   try {
//     const { email } = req.body;

//     const user = await User.findOne({ email });
//     if (!user) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     const otp = generateOTP();
//     user.otp = otp.toString();
//     user.otpExpiry = Date.now() + 10 * 60 * 1000;
//     await user.save();

//     await sendEmail({
//       to: email,
//       subject: "Password Reset OTP",
//       text: `Your password reset OTP is ${otp}`,
//     });

//     res.json({ message: "OTP sent to email" });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

export const forgotPassword = async (req, res) => {
  try {
    const { phone } = req.body;

const formattedPhone = formatPhoneNumber(phone);

const user = await User.findOne({
    phone: formattedPhone,
});
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const otp = generateOTP();
    const hashedOTP = await bcrypt.hash(otp, 10);

    user.otp = hashedOTP;
    user.otpExpiry = Date.now() + 10 * 60 * 1000;

    await user.save();

    await sendWhatsappOTP({
phone: formattedPhone,
      otp,
    });

    res.status(200).json({
      message: "Password reset OTP sent successfully.",
    });
  } catch (error) {
    console.error("Forgot Password Error:", error);
    res.status(500).json({
      message: error.message,
    });
  }
};


/* ===========================
   RESET PASSWORD
=========================== */
// export const resetPassword = async (req, res) => {
//   try {
//     const { email, otp, newPassword } = req.body;

//     const user = await User.findOne({ email }).select("+password");

//     if (!user || user.otp !== otp.toString() || user.otpExpiry < Date.now()) {
//       return res.status(400).json({ message: "Invalid or expired OTP" });
//     }

//     user.password = await bcrypt.hash(newPassword, 10);
//     user.otp = null;
//     user.otpExpiry = null;
//     await user.save();

//     res.json({ message: "Password reset successful" });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };


export const resetPassword = async (req, res) => {
  try {

const { phone, otp, newPassword } = req.body;

// const { phone, otp, newPassword } = req.body;

const formattedPhone = formatPhoneNumber(phone);

const user = await User.findOne({
    phone: formattedPhone,
})
    .select("+password +otp");

    if (!user || user.otpExpiry < Date.now()) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }

    const isMatch = await bcrypt.compare(otp, user.otp);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.otp = null;
    user.otpExpiry = null;

    await user.save();

    res.json({ message: "Password reset successful" });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

/* ===========================
   PHONE OTP LOGIN
=========================== */
export const sendPhoneOTP = async (req, res) => {
  try {
    const { phone } = req.body;

    let user = await User.findOne({ phone });
    const otp = generateOTP();

    if (!user) {
      user = await User.create({
        name: "Phone User",
        phone,
        otp: otp.toString(),
        otpExpiry: Date.now() + 10 * 60 * 1000,
        isPhoneVerified: false,
      });
    } else {
      user.otp = otp.toString();
      user.otpExpiry = Date.now() + 10 * 60 * 1000;
      await user.save();
    }

    console.log(`📱 OTP for ${phone}: ${otp}`);

    res.json({ message: "OTP sent to phone (mock)" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const verifyPhoneOTP = async (req, res) => {
  try {
    const { phone, otp, name, email } = req.body;

    const user = await User.findOne({ phone });

    if (!user || user.otp !== otp.toString() || user.otpExpiry < Date.now()) {
      return res.status(400).json({ message: "Invalid or expired OTP" });
    }

    user.isPhoneVerified = true;
    if (name) user.name = name;
    if (email) user.email = email;

    user.otp = null;
    user.otpExpiry = null;
    await user.save();

    res.json({
      message: "Phone login successful",
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const googleLogin = async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ message: "Google token required" });
    }

    const payload = await verifyGoogleToken(token);

    const { email, name } = payload;

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        name,
        email,
        isEmailVerified: true,
      });
    }

    const tokens = generateToken(user._id);

    res.json({
      message: "Google login successful",
      user,
      token: tokens,
    });
  } catch (error) {
    res.status(401).json({ message: "Invalid Google token" });
  }
};

/* ===========================
   GET CUSTOMER PROFILE
=========================== */
// export const getCustomerProfile = async (req, res) => {
//   try {
//     // req.user comes from protect middleware
//     const user = req.user;

//     if (user.role !== "customer") {
//       return res.status(403).json({ message: "Access denied" });
//     }

//     res.json({
//       _id: user._id,
//       name: user.name,
//       email: user.email,
//       phone: user.phone,
//       address: user.address,
//       profileImage: user.profileImage || { url: "", public_id: "" },
//       role: user.role,
//       isEmailVerified: user.isEmailVerified,
//       isPhoneVerified: user.isPhoneVerified,
//       createdAt: user.createdAt,
//     });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// };

export const getMyProfile = async (req, res) => {
  try {
    const user = req.user;
    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      profileImage: user.profileImage || { url: "", public_id: "" },
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      createdAt: user.createdAt,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

//LOGOUT USER (revokes active session server-side & clears HTTP-only cookie)
export const logoutUser = async (req, res) => {
  try {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : req.cookies?.token || null;

    if (token && process.env.JWT_SECRET) {
      try {
        const jwtLib = (await import("jsonwebtoken")).default;
        const decoded = jwtLib.verify(token, process.env.JWT_SECRET);
        if (decoded?.id) {
          await User.findByIdAndUpdate(decoded.id, { $inc: { tokenVersion: 1 } });
        }
      } catch {
        // Ignore expired/invalid token during logout
      }
    }

    clearSessionCookie(res);
    res.json({ message: "Logged out successfully" });
  } catch (error) {
    clearSessionCookie(res);
    res.json({ message: "Logged out successfully" });
  }
};

/* ===========================
   UPDATE PASSWORD (LOGGED USER)
=========================== */
export const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) {
      return res.status(400).json({ message: "Current password incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ===========================
   DELETE MY ACCOUNT (LEGACY ROUTE - NO BYPASS ALLOWED)
   Redirects through strict OTP + active-order verification
=========================== */
export const deleteMe = async (req, res) => {
  return res.status(400).json({
    code: "OTP_VERIFICATION_REQUIRED",
    message:
      "Direct account deletion is disabled. Please verify your WhatsApp OTP through the account deletion flow.",
  });
};

// UPDATE CUSTOMER PROFILE (verified mobile number CANNOT be changed directly without OTP)
export const updateCustomerProfile = async (req, res) => {
  try {
    const { name, email, phone, address } = req.body;

    const user = await User.findById(req.user._id);

    if (!user || user.isDeleted) {
      return res.status(404).json({ message: "User not found" });
    }

    // Block direct modification of verified mobile number — require WhatsApp OTP change flow
    if (phone !== undefined && String(phone).trim() !== "") {
      const incomingNorm = normalizeIndianPhone(phone);
      const currentNorm = normalizeIndianPhone(user.phone);
      if (incomingNorm && currentNorm && incomingNorm !== currentNorm) {
        return res.status(400).json({
          code: "PHONE_OTP_REQUIRED",
          message:
            "Verified mobile number cannot be changed directly. Please use the WhatsApp OTP mobile-number verification flow.",
        });
      }
    }

    if (email !== undefined && String(email).trim() !== "") {
      const cleanEmail = String(email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
        return res.status(400).json({ message: "Please enter a valid email address" });
      }
      const existingEmail = await User.findOne({
        email: cleanEmail,
        _id: { $ne: user._id },
      });
      if (existingEmail) {
        return res.status(409).json({ message: "Email address is already in use" });
      }
      user.email = cleanEmail;
    }

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (address !== undefined) {
      user.address = String(address);
    }

    const updatedUser = await user.save();

    res.json({
      message: "Profile updated successfully",
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email || "",
        phone: updatedUser.phone,
        address: updatedUser.address,
        profileImage: updatedUser.profileImage || { url: "", public_id: "" },
        role: updatedUser.role,
        authMethod: updatedUser.authMethod,
        isPhoneVerified: updatedUser.isPhoneVerified,
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadProfileImage = async (req, res) => {
  try {
    if (!req.file || !req.file.path) {
      return res.status(400).json({ message: "No image uploaded" });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Delete the previous R2 object
    if (user.profileImage?.public_id) {
      await deleteFromCloudflare(user.profileImage.public_id);
    }

    // Save new image
    user.profileImage = {
      url: req.file.path,
      public_id: req.file.filename,
    };

    await user.save();

    res.json({
      message: "Profile image updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Image upload failed" });
  }
};
