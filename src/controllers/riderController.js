
const asyncHandler = require("../utils/asyncHandler");
const {
  updateRiderLocation
} = require("../services/riderLocationService");

const updateLocation = asyncHandler(async (req, res) => {
  const riderId = req.params.id;

  if (riderId !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        code: "FORBIDDEN",
        message: "You can update only your own location"
      }
    });
  }

  const { latitude, longitude } = req.validatedBody;

  const location = await updateRiderLocation(
    riderId,
    latitude,
    longitude
  );

  res.status(200).json({
    success: true,
    message: "Rider location updated",
    data: location
  });
});

module.exports = { updateLocation };
