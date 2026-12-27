
const express = require("express");
const { z } = require("zod");

const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const { updateLocation } = require("../controllers/riderController");

const router = express.Router();

const {
  getRiderOffers,
  acceptOffer
} = require("../controllers/riderOfferController");

const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180)
}).strict();

router.post(
  "/:id/location",
  protect,
  authorize("rider"),
  validate(locationSchema),
  updateLocation
);

// View rider offers
router.get(
  "/:id/offers",
  protect,
  authorize("rider"),
  getRiderOffers
);

// Accept an offer
router.post(
  "/:id/offers/:offerId/accept",
  protect,
  authorize("rider"),
  acceptOffer
);

module.exports = router;
