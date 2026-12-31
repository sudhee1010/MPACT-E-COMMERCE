import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cron from "node-cron";
import connectDB from "./config/db.js";
import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import adminOrderRoutes from "./routes/adminOrderRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import uploadRoutes from "./routes/uploadRouter.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import adminUserRoutes from "./routes/adminUserRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import couponRoutes from "./routes/couponRoutes.js";
import bannerRoutes from "./routes/bannerRoutes.js";
import heroBannerRoutes from "./routes/heroBannerRoutes.js";
import videoRoutes from "./routes/videoRoutes.js";
import videoHomeRoutes from "./routes/videoHomeRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import blogRoutes from "./routes/blogRoutes.js";
import blogCategoryRoutes from "./routes/blogCategoryRoutes.js";
import cookieParser from "cookie-parser";
import aboutusRoutes from "./routes/aboutusRoutes.js"
import addressRoutes from "./routes/addressRoutes.js";
import { cleanupUnverifiedUsers } from "./utils/cleanupUnverifiedUsers.js";
import { startOrderCleanupJob } from "./utils/orderCleanup.js";
import distributorEnquiryRoutes from "./routes/distributerEnquiryRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js"
import inventoryRoutes from "./routes/inventoryRoutes.js"
import reportRoutes from "./routes/reportRoutes.js";
import faqRoutes from "./routes/faqRoutes.js";
import helpRoutes from "./routes/helpRoutes.js";
import subscriberRoutes from "./routes/subscriberRoutes.js";
import topOfferRoutes from "./routes/topOfferRoutes.js";
import storeSettingsRoutes from "./routes/storeSettingsRoutes.js";
import shiprocketRoutes from "./routes/shiprocketRoutes.js";
import fuelEarnShareRoutes from "./routes/fuelEarnShareRoutes.js";
import { handleShiprocketWebhook } from "./controllers/shiprocketController.js";


dotenv.config();
const app = express();
connectDB();


// Middlewares
// app.use(cors());
app.set("trust proxy", 1);
const allowedOrigins = [
  "https://www.mpact.fit",
  "https://mpact.fit",
  // "http://localhost:3000",
  // "http://localhost:5173",
  // "http://localhost:5000",
  // "http://127.0.0.1:3000",
  // "http://127.0.0.1:5173",
];

app.use(
  cors({
    origin: function (origin, callback) {
      // if (!origin || allowedOrigins.includes(origin) || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    exposedHeaders: ["set-cookie"],
  })
);
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  })
);
app.use(cookieParser());
app.use("/uploads", express.static("uploads"));
cron.schedule("*/30 * * * *", cleanupUnverifiedUsers);
startOrderCleanupJob();


// Test route
app.get("/", (req, res) => {
  res.send("API is running...");
});

app.use("/api/users", userRoutes)
app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/admin", adminDashboardRoutes);
app.use("/api/admin/users", adminUserRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/hero-banners", heroBannerRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/videohome", videoHomeRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/blog-categories", blogCategoryRoutes);
app.use("/api/aboutus", aboutusRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/distributor", distributorEnquiryRoutes);
app.use("/api/invoice", invoiceRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/faqs", faqRoutes);
app.use("/api/help", helpRoutes);
app.use("/api/subscribe", subscriberRoutes);
app.use("/api/topoffers", topOfferRoutes);
app.use("/api/store-settings", storeSettingsRoutes);
app.use("/api/shiprocket", shiprocketRoutes);
app.use("/api/fuel-earn-share", fuelEarnShareRoutes);
// Shiprocket rejects webhook URLs containing keywords like "shiprocket", "kartrocket", "sr", or "kr"
app.post("/api/delivery/tracking-webhook", handleShiprocketWebhook);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});