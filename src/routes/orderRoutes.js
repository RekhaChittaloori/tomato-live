
const express = require("express");
const { z } = require("zod");

const {
  placeOrder,
  updateOrderStatus,
  getOrder,
} = require("../controllers/orderController");

const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { trackOrder } = require("../controllers/trackingController");

const router = express.Router();

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ID");


const createOrderSchema = z.object({
  restaurantId: objectIdSchema,

  items: z.array(
    z.object({
      name: z.string().trim().min(1).max(100),
      quantity: z.number().int().min(1).max(50),
      unitPrice: z.number().min(0).max(100000),
    }).strict()
  ).min(1).max(50),

  deliveryLocation: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180)
  }).strict()

}).strict();


const updateStatusSchema = z.object({
  status: z.enum([
    "ACCEPTED",
    "READY",
    "PICKED_UP",
    "DELIVERED",
    "CANCELLED",
  ]),
}).strict();

router.post(
  "/",
  protect,
  validate(createOrderSchema),
  (req, res, next) => {
    if (req.user.role !== "customer") {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Only customers can place orders",
        },
      });
    }
    next();
  },
  placeOrder
);

router.post(
  "/:id/status",
  protect,
  (req, res, next) => {
    if (!objectIdSchema.safeParse(req.params.id).success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ID",
          message: "Invalid order ID",
        },
      });
    }
    next();
  },
  validate(updateStatusSchema),
  updateOrderStatus
);

router.get(
  "/:id",
  protect,
  (req, res, next) => {
    if (!objectIdSchema.safeParse(req.params.id).success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ID",
          message: "Invalid order ID",
        },
      });
    }
    next();
  },
  getOrder
);

router.get(
  "/:id/track",
  protect,
  (req, res, next) => {
    if (!objectIdSchema.safeParse(req.params.id).success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ID",
          message: "Invalid order ID",
        },
      });
    }
    next();
  },
  trackOrder
);

module.exports = router;
