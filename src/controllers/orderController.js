
const Order = require("../models/Order");
const asyncHandler = require("../utils/asyncHandler");
const {
  createOrder,
  transitionOrder,
} = require("../services/orderService");
const { enqueueDispatch } = require("../services/dispatchService");

const placeOrder = asyncHandler(async (req, res) => {
  const idempotencyKey = req.headers["idempotency-key"];

  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 8 ||
    idempotencyKey.length > 128
  ) {
    return res.status(400).json({
      success: false,
      error: {
        code: "INVALID_IDEMPOTENCY_KEY",
        message: "Provide an Idempotency-Key header between 8 and 128 characters",
      },
    });
  }

  const result = await createOrder(
    req.user._id,
    idempotencyKey,
    req.validatedBody
  );

  res.status(result.duplicate ? 200 : 201).json({
    success: true,
    message: result.duplicate
      ? "Existing order returned"
      : "Order placed successfully",
    data: {
      order: result.order,
      duplicate: result.duplicate,
    },
  });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const order = await transitionOrder(
    req.params.id,
    req.user,
    req.validatedBody.status
  );

  // Start rider dispatch when the restaurant marks the order READY
  if (order.status === "READY" && !order.riderId) {
    await enqueueDispatch(order._id);
  }

  res.status(200).json({
    success: true,
    message: "Order status updated",
    data: { order },
  });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    return res.status(404).json({
      success: false,
      error: {
        code: "ORDER_NOT_FOUND",
        message: "Order not found",
      },
    });
  }

  const userId = req.user._id.toString();

  const isOwner =
    order.customerId.toString() === userId ||
    order.restaurantId.toString() === userId ||
    (order.riderId && order.riderId.toString() === userId);

  if (!isOwner && req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "You cannot view this order",
      },
    });
  }

  res.status(200).json({
    success: true,
    data: { order },
  });
});

module.exports = {
  placeOrder,
  updateOrderStatus,
  getOrder,
};
