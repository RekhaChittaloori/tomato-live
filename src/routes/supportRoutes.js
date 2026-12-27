
const express = require("express");
const { z } = require("zod");

const { askSupport } = require("../controllers/supportController");
const { protect } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");

const router = express.Router();

const supportSchema = z.object({
  orderId: z.string().regex(/^[0-9a-fA-F]{24}$/),
  question: z.string().trim().min(3).max(1000),
}).strict();

router.post(
  "/ask",
  protect,
  validate(supportSchema),
  askSupport
);

module.exports = router;
