
const Redis = require("ioredis");

const redisUrl = process.env.REDIS_URL;

if (!redisUrl) {
  throw new Error("REDIS_URL environment variable is missing");
}

const redis = new Redis(redisUrl, {
  lazyConnect: true,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true
});

redis.on("error", (error) => {
  console.error("Redis error:", error.message);
});

const connectRedis = async () => {
  await redis.connect();
  await redis.ping();
  console.log("Redis connected successfully");
};

module.exports = { redis, connectRedis };
