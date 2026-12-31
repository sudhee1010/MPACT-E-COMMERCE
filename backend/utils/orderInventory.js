import mongoose from "mongoose";
import Product from "../models/Product.js";
import Inventory from "../models/Inventory.js";
import StockMovement from "../models/StockMovement.js";

/**
 * Deducts Product & Main Warehouse Inventory stock for an order once.
 * Safe to call inside a transaction or standalone (e.g. Shiprocket delivered webhook).
 */
export const deductStockForDeliveredOrder = async (order, session = null) => {
  if (!order || order.isStockReduced) {
    return false;
  }

  for (const item of order.orderItems || []) {
    const productQuery = Product.findById(item.product);
    const product = session ? await productQuery.session(session) : await productQuery;

    if (!product) {
      throw new Error("Product not found");
    }

    if (product.countInStock < item.quantity) {
      throw new Error(`Insufficient stock for ${product.name}`);
    }

    product.countInStock -= item.quantity;
    await product.save(session ? { session } : {});

    const invQuery = Inventory.findOne({
      product: item.product,
      warehouse: "Main Warehouse",
    });
    const inventory = session ? await invQuery.session(session) : await invQuery;

    if (inventory) {
      if (inventory.currentStock < item.quantity) {
        throw new Error(`Inventory mismatch for ${product.name}`);
      }

      inventory.currentStock -= item.quantity;
      await inventory.save(session ? { session } : {});

      await StockMovement.create(
        [
          {
            product: item.product,
            warehouse: inventory.warehouse,
            type: "Out",
            quantity: -item.quantity,
            reason: `Order Delivered #${order._id}`,
          },
        ],
        session ? { session } : {}
      );
    }
  }

  order.isStockReduced = true;
  return true;
};

/**
 * Restores stock when a returned/RTO order is received back.
 */
export const restoreStockForReturnedOrder = async (order) => {
  if (!order || !order.isStockReduced) {
    return false;
  }

  for (const item of order.orderItems || []) {
    await Product.findByIdAndUpdate(item.product, {
      $inc: { countInStock: item.quantity },
    });

    await Inventory.findOneAndUpdate(
      { product: item.product, warehouse: "Main Warehouse" },
      { $inc: { currentStock: item.quantity } }
    );

    await StockMovement.create({
      product: item.product,
      warehouse: "Main Warehouse",
      type: "In",
      quantity: item.quantity,
      reason: `Order Returned #${order._id}`,
    });
  }

  order.isStockReduced = false;
  return true;
};

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
