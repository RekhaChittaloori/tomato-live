
const Order = require("../models/Order");
const { redis } = require("../config/redis");

const GEO_KEY = "riders:locations";

const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  const toRadians = (degrees) => degrees * Math.PI / 180;

  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
    Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const trackOrder = async (req, res) => {
  try {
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
          message: "You cannot track this order",
        },
      });
    }

    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    res.flushHeaders();

    let stopped = false;
    let timer = null;
    let lastStatus = null;

    const sendEvent = (event, data) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };

    const pollTracking = async () => {
      if (stopped) return;

      try {
        const currentOrder = await Order.findById(req.params.id);

        if (!currentOrder) {
          sendEvent("error", {
            code: "ORDER_NOT_FOUND",
            message: "Order no longer exists",
          });
          stopped = true;
          return res.end();
        }

        // Send an event when the order status changes.
        if (currentOrder.status !== lastStatus) {
          lastStatus = currentOrder.status;

          sendEvent("order_update", {
            orderId: currentOrder._id,
            status: currentOrder.status,
            riderId: currentOrder.riderId,
          });
        }

        // Read the assigned rider's latest Redis location.
        if (currentOrder.riderId) {
          const riderId = currentOrder.riderId.toString();

          const online = await redis.exists(
            `riders:online:${riderId}`
          );

          const positions = await redis.geopos(
            GEO_KEY,
            riderId
          );

          if (online && positions[0]) {
            const longitude = Number(positions[0][0]);
            const latitude = Number(positions[0][1]);

            const distanceKm = calculateDistanceKm(
              latitude,
              longitude,
              currentOrder.deliveryLocation.latitude,
              currentOrder.deliveryLocation.longitude
            );

            // Approximate ETA assuming 25 km/h average speed.
            const etaMinutes = Math.ceil(
              (distanceKm / 25) * 60
            );

            sendEvent("rider_location", {
              riderId,
              latitude,
              longitude,
              distanceKm: Number(distanceKm.toFixed(2)),
              etaMinutes,
            });
          } else {
            sendEvent("rider_offline", {
              riderId,
              message: "Rider location is currently unavailable",
            });
          }
        }

        // Stop tracking after a terminal order state.
        if (["DELIVERED", "CANCELLED"].includes(currentOrder.status)) {
          sendEvent("tracking_complete", {
            status: currentOrder.status,
          });

          stopped = true;
          return res.end();
        }
      } catch (error) {
        console.error("Tracking error:", error.message);

        sendEvent("error", {
          code: "TRACKING_ERROR",
          message: "Unable to retrieve tracking information",
        });

        stopped = true;
        return res.end();
      }

      if (!stopped) {
        timer = setTimeout(pollTracking, 5000);
      }
    };

    req.on("close", () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    });

    // Send the first update immediately.
    await pollTracking();
  } catch (error) {
    console.error("Tracking controller error:", error.message);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: {
          code: "TRACKING_FAILED",
          message: "Unable to start order tracking",
        },
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  }
};

module.exports = { trackOrder };
