
const { Queue } = require("bullmq");
const { redis } = require("../config/redis");

const dispatchQueue = new Queue("rider-dispatch", {
  connection: redis
});

module.exports = dispatchQueue;
