
const { redis } = require("../config/redis");

const GEO_KEY = "riders:locations";
const ONLINE_PREFIX = "riders:online:";

const updateRiderLocation = async (riderId, latitude, longitude) => {
  const now = Date.now();

  // Store longitude and latitude in Redis GEO.
  await redis.geoadd(GEO_KEY, longitude, latitude, riderId);

  // Rider stays online for 60 seconds after a location update.
  await redis.set(
    `${ONLINE_PREFIX}${riderId}`,
    now.toString(),
    "EX",
    60
  );

  return {
    riderId,
    latitude,
    longitude,
    lastSeen: new Date(now)
  };
};

const findNearbyRiders = async (latitude, longitude, radiusKm = 5) => {
  const results = await redis.georadius(
    GEO_KEY,
    longitude,
    latitude,
    radiusKm,
    "km",
    "WITHDIST",
    "ASC"
  );

  const onlineRiders = [];

  for (const [riderId, distance] of results) {
    const isOnline = await redis.exists(
      `${ONLINE_PREFIX}${riderId}`
    );

    if (isOnline) {
      onlineRiders.push({
        riderId,
        distanceKm: Number(distance)
      });
    } else {
      await redis.zrem(GEO_KEY, riderId);
    }
  }

  return onlineRiders;
};

module.exports = {
  updateRiderLocation,
  findNearbyRiders
};
