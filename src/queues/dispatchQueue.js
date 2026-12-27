
const { Queue } = require("bullmq");

const connection = {
  host: "127.0.0.1",
  port: 6379,
  maxRetriesPerRequest: null
};

const dispatchQueue = new Queue("rider-dispatch", {
  connection
});

module.exports = dispatchQueue;
