import Cart from "../models/Cart.js";
import Product from "../models/Product.js";

// 🔁 Utility function
// const calculateTotal = (items) =>
//   items.reduce((sum, item) => sum + item.price * item.quantity, 0);
const calculateTotal = (items) =>
  items.reduce(
    (sum, item) => sum + (item.price || 0) * (item.quantity || 0),
    0
  );



// ✅ Get logged-in user's cart


// export const getCart = async (req, res) => {
//   try {
//     const cart = await Cart.findOne({ user: req.user._id }).populate(
//       "items.product",
//       "name price originalPrice discountPercent images"
//     );

//     if (cart) {
//       cart.items.forEach(item => {
//         if (item.product?.price) item.price = item.product.price;
//         item.originalPrice = item.product.originalPrice || item.product.price;
//       });

//       cart.totalPrice = calculateTotal(cart.items);
//       await cart.save();
//     }

//     const TAX_RATE = 0.05;
//     const taxAmount = cart ? cart.totalPrice * TAX_RATE : 0;
//     const totalWithTax = (cart?.totalPrice || 0) + taxAmount;

//     res.json({
//       items: cart?.items || [],
//       totalPrice: cart?.totalPrice || 0,
//       taxAmount,
//       totalWithTax
//     });
//   } catch (error) {
//     res.status(500).json({ message: "Failed to fetch cart" });
//   }
// };

export const getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price originalPrice discountPercent images countInStock"
    );

    if (!cart) {
      return res.json({
        items: [],
        totalPrice: 0,
        taxAmount: 0,
        totalWithTax: 0
      });
    }

    // 🔥 Remove deleted products safely
    cart.items = cart.items.filter(item => item.product);

    cart.items.forEach(item => {
      item.price = item.product.price || 0;
      item.originalPrice =
        item.product.originalPrice || item.product.price || 0;
    });

    cart.totalPrice = calculateTotal(cart.items);
    await cart.save();

    const TAX_RATE = 0.05;
    const taxAmount = cart.totalPrice * TAX_RATE;
    const totalWithTax = cart.totalPrice + taxAmount;

    res.json({
      items: cart.items,
      totalPrice: cart.totalPrice,
      taxAmount,
      totalWithTax
    });

  } catch (error) {
    console.error("Get Cart Error:", error);
    res.status(500).json({ message: "Failed to fetch cart" });
  }
};



// ✅ Add to cart

// export const addToCart = async (req, res) => {
//   try {
//     const { productId, quantity } = req.body;

//     // 🔹 Get product
//     const product = await Product.findById(productId);

//     if (!product || !product.isActive) {
//       return res.status(404).json({ message: "Product not available" });
//     }

//     let cart = await Cart.findOne({ user: req.user._id });

//     if (!cart) {
//       cart = new Cart({ user: req.user._id, items: [] });
//     }

//     if (!quantity || quantity < 1) {
//       return res.status(400).json({ message: "Invalid quantity" });
//     }

//     // 🔹 SAFE originalPrice fallback
//     const originalPrice = product.originalPrice || product.price;

//     const existingItem = cart.items.find(
//       (item) => item.product.toString() === productId
//     );

//     if (existingItem) {
//       existingItem.quantity += quantity;

//       // 🔥 ALWAYS refresh prices
//       existingItem.price = product.price;
//       existingItem.originalPrice = originalPrice;

//     } else {
//       cart.items.push({
//         product: productId,
//         quantity,
//         price: product.price,
//         originalPrice: originalPrice
//       });
//     }

//     cart.totalPrice = calculateTotal(cart.items);
//     cart.appliedCoupon = null;

//     await cart.save();

//     // res.json(cart);

//     // 🔥 RE-FETCH POPULATED CART
//     const updatedCart = await Cart.findOne({ user: req.user._id }).populate(
//       "items.product",
//       "name price originalPrice discountPercent images"
//     );

//     res.json(updatedCart);

//   } catch (error) {
//     console.error("Add To Cart Error:", error);
//     res.status(500).json({ message: "Failed to add item to cart" });
//   }
// };


export const addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;

    const product = await Product.findById(productId);

    if (!product || !product.isActive) {
      return res.status(404).json({ message: "Product not available" });
    }

    if (!quantity || quantity < 1) {
      return res.status(400).json({ message: "Invalid quantity" });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const originalPrice = product.originalPrice || product.price;

    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (existingItem) {
      const newQty = existingItem.quantity + quantity;

      // ✅ STOCK CHECK ADDED
      if (newQty > product.countInStock) {
        return res.status(400).json({
          message: `Only ${product.countInStock} item available in stock`
        });
      }

      existingItem.quantity = newQty;
      existingItem.price = product.price;
      existingItem.originalPrice = originalPrice;

    } else {

      // ✅ STOCK CHECK FOR NEW ITEM
      if (quantity > product.countInStock) {
        return res.status(400).json({
          message: `Only ${product.countInStock} item available in stock`
        });
      }

      cart.items.push({
        product: productId,
        quantity,
        price: product.price,
        originalPrice: originalPrice
      });
    }

    cart.totalPrice = calculateTotal(cart.items);
    cart.appliedCoupon = null;

    await cart.save();

    const updatedCart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price originalPrice discountPercent images countInStock"
    );

    res.json(updatedCart);

  } catch (error) {
    console.error("Add To Cart Error:", error);
    res.status(500).json({ message: "Failed to add item to cart" });
  }
};




// ✅ Update quantity

// export const updateCartItem = async (req, res) => {
//   try {
//     const { productId, quantity } = req.body;

//     const product = await Product.findById(productId);
//     if (!product) {
//       return res.status(404).json({ message: "Product not found" });
//     }

//     const cart = await Cart.findOne({ user: req.user._id });
//     if (!cart) return res.status(404).json({ message: "Cart not found" });

//     const item = cart.items.find(
//       (item) => item.product.toString() === productId
//     );

//     if (!item) return res.status(404).json({ message: "Item not found" });

//     // If quantity becomes 0 → remove item
//     if (quantity < 1) {
//       cart.items = cart.items.filter(
//         (i) => i.product.toString() !== productId
//       );
//     } else {
//       item.quantity = quantity;

//       // 🔥 Refresh prices always
//       item.price = product.price;
//       item.originalPrice = product.originalPrice || product.price;
//     }

//     cart.totalPrice = calculateTotal(cart.items);
//     cart.appliedCoupon = null;

//     await cart.save();

//     // 🔥 RE-FETCH POPULATED CART
//     const updatedCart = await Cart.findOne({ user: req.user._id }).populate(
//       "items.product",
//       "name price originalPrice discountPercent images"
//     );

//     res.json(updatedCart);
//   } catch (error) {
//     console.error("Update Cart Item Error:", error);
//     res.status(500).json({ message: "Failed to update cart item" });
//   }
// };


export const updateCartItem = async (req, res) => {
  try {
    const { productId, quantity } = req.body;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const item = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (!item) return res.status(404).json({ message: "Item not found" });

    if (quantity < 1) {
      cart.items = cart.items.filter(
        (i) => i.product.toString() !== productId
      );
    } else {

      // ✅ STOCK CHECK ADDED
      if (quantity > product.countInStock) {
        return res.status(400).json({
          message: `Only ${product.countInStock} item available in stock`
        });
      }

      item.quantity = quantity;
      item.price = product.price;
      item.originalPrice = product.originalPrice || product.price;
    }

    cart.totalPrice = calculateTotal(cart.items);
    cart.appliedCoupon = null;

    await cart.save();

    const updatedCart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price originalPrice discountPercent images countInStock"
    );

    res.json(updatedCart);

  } catch (error) {
    console.error("Update Cart Item Error:", error);
    res.status(500).json({ message: "Failed to update cart item" });
  }
};



// ✅ Remove item
export const removeCartItem = async (req, res) => {
  try {
    const { productId } = req.params;

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId
    );

    cart.totalPrice = calculateTotal(cart.items);
    cart.appliedCoupon = null;
    await cart.save();

    const updatedCart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price originalPrice discountPercent images"
    );

    res.json(updatedCart);
  } catch (error) {
    console.error("Remove Cart Item Error:", error);
    res.status(500).json({ message: "Failed to remove item from cart" });
  }
};




export const removeCoupon = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    cart.appliedCoupon = null;
    cart.totalPrice = calculateTotal(cart.items);
    await cart.save();

    res.json({ message: "Coupon removed", cart });
  } catch (error) {
    console.error("Remove Coupon Error:", error);
    res.status(500).json({ message: "Failed to remove coupon" });
  }
};

/* =========================================================
   SAFE GUEST CART MERGE AFTER OTP AUTHENTICATION
   POST /api/cart/merge
   Body: { items: [{ productId, quantity }] }
   - Revalidates products, active status, live DB prices & stock
   - Prevents unintended duplicate quantities (uses safe max merge)
   - Skips unavailable products safely and returns notices
========================================================= */
export const mergeGuestCart = async (req, res) => {
  try {
    const guestItems = Array.isArray(req.body?.items) ? req.body.items : [];

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const skippedItems = [];
    let mergedCount = 0;

    for (const raw of guestItems) {
      const productId = String(raw?.productId || raw?.product?._id || raw?.product || "").trim();
      const requestedQty = Math.floor(Number(raw?.quantity || raw?.qty || 0));

      if (!productId || !Number.isFinite(requestedQty) || requestedQty < 1) {
        continue;
      }

      let product;
      try {
        product = await Product.findById(productId);
      } catch {
        product = null;
      }

      if (!product || product.isActive === false) {
        skippedItems.push({ productId, reason: "Product is no longer available" });
        continue;
      }

      if (typeof product.countInStock === "number" && product.countInStock <= 0) {
        skippedItems.push({
          productId,
          name: product.name,
          reason: "Product is out of stock",
        });
        continue;
      }

      const maxStock =
        typeof product.countInStock === "number" && product.countInStock > 0
          ? product.countInStock
          : requestedQty;

      const existingItem = cart.items.find(
        (item) => item.product.toString() === product._id.toString()
      );

      const originalPrice = product.originalPrice || product.price;

      if (existingItem) {
        // Safe idempotent merge: prevent unintended duplicate doubling on repeated merges/logins
        existingItem.quantity = Math.min(Math.max(existingItem.quantity, requestedQty), maxStock);
        existingItem.price = product.price;
        existingItem.originalPrice = originalPrice;
      } else {
        cart.items.push({
          product: product._id,
          quantity: Math.min(requestedQty, maxStock),
          price: product.price,
          originalPrice,
        });
      }
      mergedCount += 1;
    }

    // Revalidate all existing items in cart against live DB prices & stock
    const validProductIds = cart.items.map((i) => i.product);
    const liveProducts = await Product.find({ _id: { $in: validProductIds }, isActive: { $ne: false } });
    const liveMap = new Map(liveProducts.map((p) => [p._id.toString(), p]));

    cart.items = cart.items
      .filter((item) => liveMap.has(item.product.toString()))
      .map((item) => {
        const prod = liveMap.get(item.product.toString());
        const stockCap =
          typeof prod.countInStock === "number" && prod.countInStock > 0
            ? prod.countInStock
            : item.quantity;
        item.quantity = Math.min(Math.max(item.quantity, 1), stockCap);
        item.price = prod.price;
        item.originalPrice = prod.originalPrice || prod.price;
        return item;
      });

    cart.totalPrice = calculateTotal(cart.items);
    await cart.save();

    const populatedCart = await Cart.findOne({ user: req.user._id }).populate(
      "items.product",
      "name price originalPrice discountPercent images countInStock"
    );

    const TAX_RATE = 0.05;
    const totalPrice = populatedCart?.totalPrice || 0;
    const taxAmount = Math.round(totalPrice * TAX_RATE * 100) / 100;
    const totalWithTax = Math.round((totalPrice + taxAmount) * 100) / 100;

    res.json({
      items: populatedCart?.items || [],
      totalPrice,
      taxAmount,
      totalWithTax,
      appliedCoupon: populatedCart?.appliedCoupon || null,
      mergedCount,
      skippedItems,
    });
  } catch (error) {
    console.error("Merge Guest Cart Error:", error);
    res.status(500).json({ message: "Failed to merge guest cart" });
  }
};

