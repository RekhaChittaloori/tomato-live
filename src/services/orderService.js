
const crypto = require("crypto");
const Order = require("../models/Order");
const User = require("../models/User");

const createOrder = async (customerId, idempotencyKey, input) => {
const normalizedInput = {
  restaurantId: input.restaurantId,
  items: input.items,
  deliveryLocation: input.deliveryLocation
};

  const requestHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(normalizedInput))
    .digest("hex");

  // Return the original order if this request was already processed.
  const existing = await Order.findOne({
    customerId,
    idempotencyKey,
  });

  if (existing) {
    if (existing.requestHash !== requestHash) {
      const error = new Error(
        "Idempotency key was already used with different order data"
      );
      error.statusCode = 409;
      error.code = "IDEMPOTENCY_CONFLICT";
      throw error;
    }

    return { order: existing, duplicate: true };
  }

  const restaurant = await User.findOne({
    _id: input.restaurantId,
    role: "restaurant",
    isActive: true,
  });

  if (!restaurant) {
    const error = new Error("Restaurant not found");
    error.statusCode = 404;
    error.code = "RESTAURANT_NOT_FOUND";
    throw error;
  }

  const total = input.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );

  try {
    const order = await Order.create({
      customerId,
      restaurantId: input.restaurantId,
      items: input.items,
      total: Number(total.toFixed(2)),
      idempotencyKey,
      requestHash,
      status: "PLACED",
      paymentStatus: "PENDING",
      deliveryLocation: input.deliveryLocation,
    });

    return { order, duplicate: false };
  } catch (error) {
    // Handles two identical requests arriving at almost the same time.
    if (error.code === 11000) {
      const order = await Order.findOne({
        customerId,
        idempotencyKey,
      });

      if (order && order.requestHash === requestHash) {
        return { order, duplicate: true };
      }

      const conflict = new Error(
        "Idempotency key was already used with different order data"
      );
      conflict.statusCode = 409;
      conflict.code = "IDEMPOTENCY_CONFLICT";
      throw conflict;
    }

    throw error;
  }
};

const transitionOrder = async (orderId, user, nextStatus) => {
  const order = await Order.findById(orderId);

  if (!order) {
    const error = new Error("Order not found");
    error.statusCode = 404;
    error.code = "ORDER_NOT_FOUND";
    throw error;
  }

  const currentStatus = order.status;

  const transitions = {
    PLACED: ["ACCEPTED", "CANCELLED"],
    ACCEPTED: ["READY", "CANCELLED"],
    READY: ["PICKED_UP", "CANCELLED"],
    PICKED_UP: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
  };

  if (!transitions[currentStatus].includes(nextStatus)) {
    const error = new Error(
      `Cannot change order from ${currentStatus} to ${nextStatus}`
    );
    error.statusCode = 409;
    error.code = "INVALID_ORDER_TRANSITION";
    throw error;
  }

  // Check who is allowed to perform each transition.
  const isRestaurant = user.role === "restaurant" &&
    order.restaurantId.toString() === user._id.toString();

  const isCustomer = user.role === "customer" &&
    order.customerId.toString() === user._id.toString();

  const isAssignedRider = user.role === "rider" &&
    order.riderId &&
    order.riderId.toString() === user._id.toString();

  const isAdmin = user.role === "admin";

  let permitted = false;

  if (["ACCEPTED", "READY"].includes(nextStatus)) {
    permitted = isRestaurant || isAdmin;
  } else if (["PICKED_UP", "DELIVERED"].includes(nextStatus)) {
    permitted = isAssignedRider || isAdmin;
  } else if (nextStatus === "CANCELLED") {
    permitted = isAdmin ||
      (isCustomer && currentStatus === "PLACED") ||
      (isRestaurant && ["PLACED", "ACCEPTED"].includes(currentStatus));
  }

  if (!permitted) {
    const error = new Error("You cannot perform this order transition");
    error.statusCode = 403;
    error.code = "FORBIDDEN";
    throw error;
  }

  // M6 payment integration: an unpaid order cannot be accepted.
  if (nextStatus === "ACCEPTED" && order.paymentStatus !== "SUCCEEDED") {
    const error = new Error("Payment must succeed before restaurant acceptance");
    error.statusCode = 409;
    error.code = "PAYMENT_NOT_COMPLETED";
    throw error;
  }

  // Conditional update prevents two concurrent requests from
  // advancing the same order from the same previous state.
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      status: currentStatus,
      ...(nextStatus === "ACCEPTED"
        ? { paymentStatus: "SUCCEEDED" }
        : {}),
    },
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  );

  if (!updatedOrder) {
    const error = new Error(
      "Order was updated by another request. Refresh and retry."
    );
    error.statusCode = 409;
    error.code = "ORDER_UPDATE_CONFLICT";
    throw error;
  }

  // Release rider capacity when an assigned order is completed or cancelled.
  if (
    order.riderId &&
    ["DELIVERED", "CANCELLED"].includes(nextStatus)
  ) {
    const releaseResult = await User.updateOne(
      {
        _id: order.riderId,
        activeOrderCount: { $gt: 0 },
      },
      {
        $inc: { activeOrderCount: -1 },
      }
    );

    if (releaseResult.modifiedCount !== 1) {
      console.error(
        `Could not release capacity for rider ${order.riderId}`
      );
    }
  }

  return updatedOrder;
};

module.exports = { createOrder, transitionOrder };
