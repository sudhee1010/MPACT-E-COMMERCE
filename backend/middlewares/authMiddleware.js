import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const getTokenFromRequest = (req) => {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.split(" ")[1];
  }

  return req.cookies?.token || null;
};

export const protect = async (req, res, next) => {
  try {
    // 1️⃣ Read token from Authorization header first, then from HTTP-only cookie
    const token = getTokenFromRequest(req);

    if (!token) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    // 2️⃣ Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3️⃣ Attach user to request (exclude password)
    const user = await User.findById(decoded.id).select("-password");

    if (!user || user.isDeleted) {
      return res.status(401).json({ message: "Account not found or deleted" });
    }

    if (user.isBanned) {
      return res.status(403).json({ message: "Your account has been suspended" });
    }

    // Revoke old tokens after explicit logout / session invalidation
    if (
      decoded.tv !== undefined &&
      Number(decoded.tv) !== Number(user.tokenVersion || 0)
    ) {
      return res.status(401).json({ message: "Session expired. Please log in again." });
    }

    // Allow verified WhatsApp OTP accounts OR legacy email-verified accounts
    if (!user.isPhoneVerified && !user.isEmailVerified) {
      return res.status(403).json({ message: "Please verify your WhatsApp number first" });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Not authorized, token invalid" });
  }
};

