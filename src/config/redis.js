
const Redis = require("ioredis");

const redis = new Redis(
  process.env.REDIS_URL || "redis://127.0.0.1:6379",
  {
    lazyConnect: true,
    maxRetriesPerRequest: 3
  }
);

redis.on("error", (error) => {
  console.error("Redis error:", error.message);
});

const connectRedis = async () => {
  await redis.connect();
  await redis.ping();
  console.log("Redis connected successfully");
};

module.exports = { redis, connectRedis };
