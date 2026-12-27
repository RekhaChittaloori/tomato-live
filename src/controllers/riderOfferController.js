
const mongoose = require("mongoose");

const User = require("../models/User");
const Order = require("../models/Order");
const Offer = require("../models/Offer");
const asyncHandler = require("../utils/asyncHandler");

const createError = (message, statusCode, code) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
};

// GET: View rider's offers
const getRiderOffers = asyncHandler(async (req, res) => {
  const riderId = req.params.id;

  if (riderId !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "You can view only your own offers"
      }
    });
  }

  const offers = await Offer.find({ riderId })
    .populate("orderId", "status total")
    .sort({ createdAt: -1 })
    .limit(50);

  res.status(200).json({
    success: true,
    count: offers.length,
    data: offers
  });
});

// POST: Accept an offer safely
const acceptOffer = asyncHandler(async (req, res) => {
  const riderId = req.params.id;
  const { offerId } = req.params;

  if (riderId !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "You can accept only your own offers"
      }
    });
  }

  const session = await mongoose.startSession();
  let acceptedOrder;

  try {
    await session.withTransaction(async () => {
      // Claim the offer only if it is still pending and unexpired.
      const offer = await Offer.findOneAndUpdate(
        {
          _id: offerId,
          riderId,
          status: "PENDING",
          expiresAt: { $gt: new Date() }
        },
        {
          $set: { status: "ACCEPTED" }
        },
        {
          new: true,
          session
        }
      );

      if (!offer) {
        throw createError(
          "Offer is unavailable or has expired",
          409,
          "OFFER_UNAVAILABLE"
        );
      }

      // Atomically reserve one unit of rider capacity.
      const rider = await User.findOneAndUpdate(
        {
          _id: riderId,
          role: "rider",
          isActive: true,
          isAvailable: true,
          $expr: {
            $lt: ["$activeOrderCount", "$capacity"]
          }
        },
        {
          $inc: { activeOrderCount: 1 }
        },
        {
          new: true,
          session
        }
      );

      if (!rider) {
        throw createError(
          "Rider has no available capacity",
          409,
          "RIDER_CAPACITY_FULL"
        );
      }

      // Only one rider can claim an unassigned READY order.
      const order = await Order.findOneAndUpdate(
        {
          _id: offer.orderId,
          status: "READY",
          riderId: null
        },
        {
          $set: { riderId }
        },
        {
          new: true,
          session
        }
      );

      if (!order) {
        throw createError(
          "Order has already been assigned or is unavailable",
          409,
          "ORDER_ALREADY_ASSIGNED"
        );
      }

      acceptedOrder = order;
    });
  } finally {
    await session.endSession();
  }

  res.status(200).json({
    success: true,
    message: "Order accepted successfully",
    data: {
      order: acceptedOrder
    }
  });
});

module.exports = {
  getRiderOffers,
  acceptOffer
};
