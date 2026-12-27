
require("dotenv").config();

// TEMPORARY DEPLOYMENT DIAGNOSTICS
console.log("Environment check:", {
  REDIS_URL_EXISTS: !!process.env.REDIS_URL,
  REDIS_URL_PROTOCOL: process.env.REDIS_URL
    ? process.env.REDIS_URL.split(":")[0]
    : "MISSING",
  MONGODB_URI_EXISTS: !!process.env.MONGODB_URI
});

const app = require("./app");
const connectDB = require("./config/db");
const { connectRedis } = require("./config/redis");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();

    require("./workers/dispatchWorker");
    console.log("Rider dispatch worker started");

    app.listen(PORT, () => {
      console.log(`Tomato Live server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
