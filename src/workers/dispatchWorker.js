
const { Worker, Queue } = require("bullmq");
const { redis } = require("../config/redis");

const Order = require("../models/Order");
const User = require("../models/User");
const Offer = require("../models/Offer");

const connection = {
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null
};

const dispatchQueue = new Queue("rider-dispatch", { connection });

const worker = new Worker(
  "rider-dispatch",
  async (job) => {
    const { orderId, excludedRiderIds = [] } = job.data;

    if (job.name === "expire-offer") {
      const offer = await Offer.findOneAndUpdate(
        {
          _id: job.data.offerId,
          status: "PENDING",
          expiresAt: { $lte: new Date() }
        },
        { $set: { status: "EXPIRED" } },
        { returnDocument: "after" }
      );

      if (offer) {
        await dispatchQueue.add("dispatch-order", {
          orderId,
          excludedRiderIds: [
            ...excludedRiderIds,
            offer.riderId.toString()
          ]
        });
      }

      return;
    }

    const order = await Order.findById(orderId);

    if (!order || order.status !== "READY" || order.riderId) {
      console.log("Order not eligible for dispatch:", {
        found: !!order,
        status: order?.status,
        riderId: order?.riderId
      });
      return;
    }

    const nearby = await redis.georadius(
      "riders:locations",
      order.deliveryLocation.longitude,
      order.deliveryLocation.latitude,
      5,
      "km",
      "WITHDIST",
      "ASC"
    );

    console.log("Nearby riders:", nearby);

    const excluded = new Set(excludedRiderIds.map(String));

    for (const [riderId, distance] of nearby) {
      console.log("Checking rider:", riderId);

      if (excluded.has(riderId)) {
        console.log("Skipped: rider excluded");
        continue;
      }

      const rider = await User.findOne({
        _id: riderId,
        role: "rider",
        isActive: true,
        isAvailable: true,
        $expr: { $lt: ["$activeOrderCount", "$capacity"] }
      });

      console.log("MongoDB rider match:", rider ? {
        id: rider._id.toString(),
        active: rider.isActive,
        available: rider.isAvailable,
        activeOrders: rider.activeOrderCount,
        capacity: rider.capacity
      } : null);

      if (!rider) continue;

      const isOnline = await redis.exists(`riders:online:${riderId}`);
      console.log("Redis online key:", isOnline);

      if (!isOnline) continue;

      const alreadyOffered = await Offer.exists({
        orderId,
        riderId
      });

      console.log("Previously offered:", !!alreadyOffered);

      if (alreadyOffered) continue;

      const offer = await Offer.create({
        orderId,
        riderId,
        distanceKm: Number(distance),
        expiresAt: new Date(Date.now() + 30000)
      });

      console.log("OFFER CREATED:", offer._id.toString());

      await dispatchQueue.add(
        "expire-offer",
        {
          orderId,
          offerId: offer._id.toString(),
          excludedRiderIds
        },
        {
          delay: 30000,
          jobId: `expire-${offer._id}`
        }
      );

      return;
    }

    console.log(`No available rider found for order ${orderId}`);
  },
  { connection }
);

worker.on("completed", (job) => {
  console.log(`Dispatch job completed: ${job.id}`);
});

worker.on("failed", (job, error) => {
  console.error(`Dispatch job failed: ${job?.id}`, error.message);
});

module.exports = { worker, dispatchQueue };
