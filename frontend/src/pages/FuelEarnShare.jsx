import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Instagram, Gift, ExternalLink } from "lucide-react";
import api from "../api/axios";
import toast from "react-hot-toast";

const INSTAGRAM_URL =
    "https://www.instagram.com/mpact.in?utm_source=ig_web_button_share_sheet&knvt=ZDNlZDc0MzIxNw==";

const FuelEarnShare = () => {
    const [code, setCode] = useState("");
    const [coupon, setCoupon] = useState(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const checkCoupon = async () => {
        try {
            setLoading(true);
            const { data } = await api.post("/api/coupons/validate-fuel", { code });
            setCoupon(data);
            toast.success("Coupon found!");
        } catch (err) {
            setCoupon(null);
            toast.error(err.response?.data?.message || "Invalid coupon");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#171717] text-white p-6">
            <div className="max-w-4xl mx-auto">

                <h1 className="text-3xl text-yellow-400 font-bold mb-6 text-center font-poppins">
                    Fuel • Share • Earn
                </h1>

                {/* INPUT */}
                <div className="flex gap-2 mb-8">
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Enter coupon code"
                        className="flex-1 p-3 bg-black border border-yellow-400 rounded"
                    />
                    <button
                        onClick={checkCoupon}
                        className="bg-yellow-400 text-black px-4 rounded font-bold"
                    >
                        {loading ? "Checking..." : "Check"}
                    </button>
                </div>

                {/* PREMIUM COUPON HEADER */}
                <div className="text-center mb-10 relative">

                    <h2 className="text-3xl md:text-4xl font-extrabold bg-gradient-to-r from-yellow-400 via-yellow-300 to-yellow-500 bg-clip-text text-transparent font-poppins">
                        Unlock Your Performance Advantage
                    </h2>

                    <div className="mt-4 mb-6 flex justify-center">
                        <div className="w-32 h-1 bg-gradient-to-r from-transparent via-yellow-400 to-transparent rounded-full"></div>
                    </div>

                    {/* IMPROVED PROMO CARD */}
                    <div className="bg-gradient-to-b from-[#1f1f1f] to-[#141414] border border-yellow-400/30 rounded-2xl p-6 md:p-8 shadow-2xl max-w-3xl mx-auto text-center">
                        <p className="text-gray-200 text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
                            Show off your{" "}
                            <span className="text-yellow-400 font-semibold">
                                MPACT Peanut Butter
                            </span>{" "}
                            moment — whether it&apos;s a gym snack, workout shot, or healthy treat!
                        </p>

                        {/* 3-STEP GRID */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6 text-left">
                            {/* Step 1 */}
                            <div className="bg-black/60 border border-yellow-400/20 rounded-xl p-4 flex flex-col gap-2">
                                <div className="flex items-center gap-2 text-yellow-400">
                                    <div className="w-8 h-8 rounded-lg bg-yellow-400/15 flex items-center justify-center shrink-0">
                                        <Camera size={16} />
                                    </div>
                                    <span className="text-xs tracking-wider text-yellow-400/90 font-semibold">
                                        STEP 01 · SNAP &amp; SHARE
                                    </span>
                                </div>
                                <p className="text-gray-300 text-sm leading-relaxed">
                                    Snap a photo or video with your MPACT Peanut Butter jar and share your genuine review.
                                </p>
                            </div>

                            {/* Step 2 */}
                            <div className="bg-black/60 border border-yellow-400/20 rounded-xl p-4 flex flex-col gap-2">
                                <div className="flex items-center gap-2 text-yellow-400">
                                    <div className="w-8 h-8 rounded-lg bg-yellow-400/15 flex items-center justify-center shrink-0">
                                        <Instagram size={16} />
                                    </div>
                                    <span className="text-xs tracking-wider text-yellow-400/90 font-semibold">
                                        STEP 02 · TAG US
                                    </span>
                                </div>
                                <p className="text-gray-300 text-sm leading-relaxed">
                                    Tag{" "}
                                    <a
                                        href={INSTAGRAM_URL}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-yellow-400 font-semibold underline decoration-yellow-400/60 underline-offset-4 hover:text-yellow-300 transition-colors"
                                    >
                                        @MPACT.IN
                                        <ExternalLink size={12} />
                                    </a>{" "}
                                    on MPACT&apos;s Instagram and post it on your Story or Post.
                                </p>
                            </div>

                            {/* Step 3 */}
                            <div className="bg-black/60 border border-yellow-400/20 rounded-xl p-4 flex flex-col gap-2">
                                <div className="flex items-center gap-2 text-yellow-400">
                                    <div className="w-8 h-8 rounded-lg bg-yellow-400/15 flex items-center justify-center shrink-0">
                                        <Gift size={16} />
                                    </div>
                                    <span className="text-xs tracking-wider text-yellow-400/90 font-semibold">
                                        STEP 03 · EARN REWARDS
                                    </span>
                                </div>
                                <p className="text-gray-300 text-sm leading-relaxed">
                                    Unlock exclusive rewards on your next order!
                                </p>
                            </div>
                        </div>

                        {/* TAG & HASHTAGS BAR */}
                        <div className="mt-6 pt-5 border-t border-yellow-400/15 flex flex-wrap items-center justify-center gap-2.5">
                            <a
                                href={INSTAGRAM_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-400 text-black font-bold text-sm hover:bg-yellow-300 transition-all shadow-md"
                            >
                                <Instagram size={15} />
                                <span>@MPACT.IN</span>
                                <ExternalLink size={13} />
                            </a>

                            <span className="px-3.5 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/35 text-yellow-300 text-sm font-semibold">
                                #MPACT
                            </span>

                            <span className="px-3.5 py-1.5 rounded-full bg-yellow-400/10 border border-yellow-400/35 text-yellow-300 text-sm font-semibold">
                                #MPACTPEANUTBUTTER
                            </span>
                        </div>
                    </div>
                </div>

                {/* COUPON DETAILS */}
                {coupon && (
                    <div className="bg-[#1f1f1f] p-6 rounded-lg border border-yellow-400/40 mb-8">

                        <h2 className="text-2xl text-yellow-400 font-bold">
                            {coupon.code}
                        </h2>

                        <p className="mt-2">
                            Discount:{" "}
                            {coupon.discountType === "percentage"
                                ? `${coupon.discountValue}% OFF`
                                : `₹${coupon.discountValue} OFF`}
                        </p>

                        <p className="mt-2 text-sm text-gray-400">
                            Valid till: {new Date(coupon.expiryDate).toLocaleDateString()}
                        </p>

                        {coupon.applicableProducts?.length > 0 ? (
                            <>
                                <h3 className="mt-6 text-yellow-400 font-semibold">
                                    Applicable Products
                                </h3>

                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 mt-4">
                                    {coupon.applicableProducts.map((item) => {
                                        const product = item.product;
                                        if (!product) return null;

                                        return (
                                            <div
                                                key={product._id}
                                                onClick={() => navigate(`/productspec/${product._id}`)}
                                                className="bg-black border border-yellow-400/30 rounded-lg p-4 cursor-pointer hover:scale-105 transition"
                                            >
                                                <img
                                                    src={product.images?.[0]?.url}
                                                    alt={product.name}
                                                    className="w-full h-40 object-cover rounded"
                                                />

                                                <h4 className="mt-3 font-bold text-white">
                                                    {product.name}
                                                </h4>

                                                <p className="text-green-400 font-semibold">
                                                    ₹{product.price}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <p className="mt-4 text-green-400 font-medium">
                                Applies to all products
                            </p>
                        )}

                        {/* <div className="mt-6 bg-yellow-400 text-black px-4 py-2 rounded font-bold text-center">
              Use this coupon at checkout
            </div> */}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FuelEarnShare;