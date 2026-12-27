
const crypto = require("crypto");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const PaymentEvent = require("../models/PaymentEvent");
const asyncHandler = require("../utils/asyncHandler");

const paymentWebhook = asyncHandler(async (req, res) => {
  const secret = process.env.WEBHOOK_SECRET;
  const signatureHeader = req.headers["x-signature"];

  if (!secret) {
    return res.status(500).json({
      success: false,
      error: { code: "WEBHOOK_CONFIG_ERROR", message: "Webhook secret is missing" },
    });
  }

  if (!Buffer.isBuffer(req.rawBody) || !signatureHeader) {
    return res.status(400).json({
      success: false,
      error: { code: "INVALID_SIGNATURE", message: "Missing raw body or signature" },
    });
  }

  // Extract timestamp and signature from the request header.
  const match = /^t=(\d+),v1=([a-f0-9]{64})$/i.exec(signatureHeader);

  if (!match) {
    return res.status(401).json({
      success: false,
      error: { code: "INVALID_SIGNATURE", message: "Invalid signature format" },
    });
  }

  const timestamp = match[1];
  const receivedSignature = match[2];

  // Reject signatures older than five minutes.
  const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));

  if (ageSeconds > 300) {
    return res.status(401).json({
      success: false,
      error: { code: "EXPIRED_SIGNATURE", message: "Webhook signature has expired" },
    });
  }

  // Recreate the expected HMAC using the exact original request bytes.
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.`)
    .update(req.rawBody)
    .digest("hex");

  const receivedBuffer = Buffer.from(receivedSignature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (!crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) {
    return res.status(401).json({
      success: false,
      error: { code: "INVALID_SIGNATURE", message: "Signature verification failed" },
    });
  }

  const { id, type, data } = req.body || {};

  if (
    typeof id !== "string" ||
    !id ||
    type !== "payment.succeeded" ||
    !data ||
    !mongoose.isValidObjectId(data.order_id) ||
    typeof data.amount !== "number" ||
    !Number.isFinite(data.amount) ||
    data.amount < 0
  ) {
    return res.status(400).json({
      success: false,
      error: { code: "INVALID_WEBHOOK_PAYLOAD", message: "Invalid payment event data" },
    });
  }

  const session = await mongoose.startSession();

  let duplicate = false;

  try {
    await session.withTransaction(async () => {
      // Check whether this exact event was already processed.
      const existingEvent = await PaymentEvent.findOne({ eventId: id }).session(session);

      if (existingEvent) {
        duplicate = true;
        return;
      }

      const order = await Order.findById(data.order_id).session(session);

      if (!order) {
        const error = new Error("Order not found");
        error.statusCode = 404;
        error.code = "ORDER_NOT_FOUND";
        throw error;
      }

      if (Number(order.total) !== data.amount) {
        const error = new Error("Payment amount does not match order total");
        error.statusCode = 400;
        error.code = "PAYMENT_AMOUNT_MISMATCH";
        throw error;
      }

      if (order.paymentStatus === "FAILED") {
        const error = new Error("Payment has already failed");
        error.statusCode = 409;
        error.code = "PAYMENT_ALREADY_FAILED";
        throw error;
      }

      if (order.paymentStatus === "PENDING") {
        const updated = await Order.updateOne(
          { _id: order._id, paymentStatus: "PENDING" },
          { $set: { paymentStatus: "SUCCEEDED" } },
          { session }
        );

        if (updated.modifiedCount !== 1) {
          const error = new Error("Payment status changed concurrently");
          error.statusCode = 409;
          error.code = "PAYMENT_UPDATE_CONFLICT";
          throw error;
        }
      } else if (order.paymentStatus !== "SUCCEEDED") {
        const error = new Error("Order payment cannot be processed");
        error.statusCode = 409;
        error.code = "INVALID_PAYMENT_STATE";
        throw error;
      }

      await PaymentEvent.create(
        [{
          eventId: id,
          orderId: order._id,
          type,
          amount: data.amount,
        }],
        { session }
      );
    });

    return res.status(200).json({
      success: true,
      message: duplicate
        ? "Payment event already processed"
        : "Payment processed successfully",
      duplicate,
    });
  } finally {
    await session.endSession();
  }
});

module.exports = { paymentWebhook };
