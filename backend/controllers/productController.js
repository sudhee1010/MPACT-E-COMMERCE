import Product from "../models/Product.js";
import Category from "../models/Category.js";
import { deleteFromCloudflare } from "../config/cloudflare.js";

const parseOptionalMetric = (raw, { fieldName, min }) => {
  if (raw === undefined) return { provided: false, value: undefined };
  if (raw === null || String(raw).trim() === "") {
    return { provided: true, value: null };
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min) {
    return {
      provided: true,
      error: `${fieldName} must be a number of at least ${min}`,
    };
  }
  return { provided: true, value: num };
};

const parseProductShippingFields = (body = {}) => {
  const result = { hasWeight: false, weight: null, hasDimensions: false, dimensions: {} };

  const weightParsed = parseOptionalMetric(body.weight, {
    fieldName: "Weight (kg)",
    min: 0.05,
  });
  if (weightParsed.error) return { error: weightParsed.error };
  if (weightParsed.provided) {
    result.hasWeight = true;
    result.weight = weightParsed.value;
  }

  const rawDims = body.dimensions && typeof body.dimensions === "object" ? body.dimensions : {};
  const dimInputs = {
    length: rawDims.length !== undefined ? rawDims.length : body.length,
    breadth: rawDims.breadth !== undefined ? rawDims.breadth : body.breadth,
    height: rawDims.height !== undefined ? rawDims.height : body.height,
  };

  for (const key of ["length", "breadth", "height"]) {
    const label = key.charAt(0).toUpperCase() + key.slice(1);
    const parsed = parseOptionalMetric(dimInputs[key], {
      fieldName: `${label} (cm)`,
      min: 1,
    });
    if (parsed.error) return { error: parsed.error };
    if (parsed.provided) {
      result.hasDimensions = true;
      result.dimensions[key] = parsed.value;
    }
  }

  return result;
};


export const getProducts = async (req, res) => {
  try {
    const {
      keyword,
      category,
      minPrice,
      maxPrice,
      rating,
      limit = 10,
      cursor
    } = req.query;

    const filter = { isActive: true };

    if (keyword) {
      filter.name = { $regex: keyword, $options: "i" };
    }

    if (category) filter.category = category;

    if (rating) {
      filter.rating = { $gte: Number(rating) };
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    // 🔥 Cursor logic
    if (cursor) {
      filter.createdAt = { $lt: new Date(cursor) };
    }

    const pageSize = Number(limit) + 1;

    const products = await Product.find(filter)
      .populate("category", "name")
      .sort({ createdAt: -1 })
      .limit(pageSize);

    const hasNextPage = products.length > limit;
    if (hasNextPage) products.pop();

    const nextCursor = hasNextPage
      ? products[products.length - 1].createdAt
      : null;

    res.json({
      products,
      pageInfo: {
        hasNextPage,
        nextCursor
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ================= GET ALL PRODUCTS (Admin) ================= */
export const getAllProducts = async (req, res) => {
  try {
    const {
      keyword,
      category,
      minPrice,
      maxPrice,
      rating,
      limit = 10,
      cursor,
      showInactive = false  // Admin can optionally filter
    } = req.query;

    // Admin can see all products (both active and inactive)
    const filter = {};

    // Optional: Filter by active status if requested
    if (showInactive === 'false' || showInactive === false) {
      filter.isActive = true;
    }

    if (keyword) {
      filter.name = { $regex: keyword, $options: "i" };
    }

    if (category) filter.category = category;

    if (rating) {
      filter.rating = { $gte: Number(rating) };
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    if (cursor) {
      filter.createdAt = { $lt: new Date(cursor) };
    }

    const pageSize = Number(limit) + 1;

    const products = await Product.find(filter)
      .populate("category", "name")
      .sort({ createdAt: -1 })
      .limit(pageSize);

    const hasNextPage = products.length > limit;
    if (hasNextPage) products.pop();

    const nextCursor = hasNextPage
      ? products[products.length - 1].createdAt
      : null;

    res.json({
      products,
      pageInfo: {
        hasNextPage,
        nextCursor
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



/**
 * @desc    Get single product
 * @route   GET /api/products/:id
 * @access  Public
 */
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true
    }).populate("category", "name");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Create product
 * @route   POST /api/products
 * @access  Admin
 */
export const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      highlights,
      category,
      originalPrice,
      price,
      images,
      countInStock
    } = req.body;

    const shippingFields = parseProductShippingFields(req.body);
    if (shippingFields.error) {
      return res.status(400).json({ message: shippingFields.error });
    }

    const categoryExists = await Category.findOne({
      _id: category,
      isActive: true
    });

    if (!categoryExists) {
      return res.status(400).json({ message: "Invalid category" });
    }

    if (price > originalPrice) {
      return res
        .status(400)
        .json({ message: "Price cannot exceed original price" });
    }

    const discountPercent =
      originalPrice > price
        ? Math.round(
          ((originalPrice - price) / originalPrice) * 100
        )
        : 0;

    const createPayload = {
      name,
      description,
      highlights,
      category,
      originalPrice,
      price,
      discountPercent,
      images,
      countInStock,
      weight: shippingFields.hasWeight ? shippingFields.weight : null,
      dimensions: {
        length: shippingFields.dimensions.length ?? null,
        breadth: shippingFields.dimensions.breadth ?? null,
        height: shippingFields.dimensions.height ?? null,
      },
    };

    const product = await Product.create(createPayload);

    res.status(201).json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


/**
 * @desc    Update product
 * @route   PUT /api/products/:id
 * @access  Admin
 */
export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // ✅ If category is updated, validate it
    if (req.body.category) {
      const categoryExists = await Category.findById( req.body.category, );

      if (!categoryExists) {
        return res.status(400).json({ message: "Invalid category" });
      }
    }

    const shippingFields = parseProductShippingFields(req.body);
    if (shippingFields.error) {
      return res.status(400).json({ message: shippingFields.error });
    }

    const { weight: _w, dimensions: _d, length: _l, breadth: _b, height: _h, ...restBody } = req.body;
    Object.assign(product, restBody);

    if (shippingFields.hasWeight) {
      product.weight = shippingFields.weight;
    }
    if (shippingFields.hasDimensions) {
      product.dimensions = {
        length:
          shippingFields.dimensions.length !== undefined
            ? shippingFields.dimensions.length
            : product.dimensions?.length ?? null,
        breadth:
          shippingFields.dimensions.breadth !== undefined
            ? shippingFields.dimensions.breadth
            : product.dimensions?.breadth ?? null,
        height:
          shippingFields.dimensions.height !== undefined
            ? shippingFields.dimensions.height
            : product.dimensions?.height ?? null,
      };
    }
    if (
      req.body.originalPrice !== undefined ||
      req.body.price !== undefined
    ) {
      const original =
        req.body.originalPrice ?? product.originalPrice;
      const selling = req.body.price ?? product.price;

      product.discountPercent =
        original > selling
          ? Math.round(((original - selling) / original) * 100)
          : 0;
    }

    const updatedProduct = await product.save();

    res.json(updatedProduct);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * @desc    Delete product (Soft delete)
 * @route   DELETE /api/products/:id
 * @access  Admin
 */
export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }
   
    // Delete images from R2
    for (const img of product.images) {
      await deleteFromCloudflare(img.public_id);
    } 

    await Product.findByIdAndDelete(req.params.id);
    

    res.json({ message: "Product removed successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ================= DELETE IMAGE ================= */

export const deleteProductImage = async (req, res) => {
  try {
    const { productId, imageId } = req.params;

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const image = product.images.find(
      img => img._id.toString() === imageId
    );

    if (!image) {
      return res.status(404).json({ message: "Image not found" });
    }

    // Delete from R2
    await deleteFromCloudflare(image.public_id);

    // Remove from DB
    product.images = product.images.filter(
      img => img._id.toString() !== imageId
    );

    await product.save();

    res.json({ message: "Image deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/* ================= UPDATE IMAGE ================= */

export const updateProductImage = async (req, res) => {
  try {
    const { productId, imageId } = req.params;

    if (!req.file) {
      return res.status(400).json({ message: "No image uploaded" });
    }

    const product = await Product.findById(productId);
    if (!product || !product.isActive) {
      return res.status(404).json({ message: "Product not found" });
    }

    const index = product.images.findIndex(
      img => img._id.toString() === imageId
    );

    if (index === -1) {
      return res.status(404).json({ message: "Image not found" });
    }

    // Delete old image
    await deleteFromCloudflare(product.images[index].public_id);

    // Replace with new image
    product.images[index] = {
      url: req.file.path,
      public_id: req.file.filename
    };

    await product.save();

    res.json({
      message: "Image updated successfully",
      image: product.images[index]
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


