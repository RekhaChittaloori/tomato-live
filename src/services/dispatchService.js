
const dispatchQueue = require("../queues/dispatchQueue");

const enqueueDispatch = async (orderId, excludedRiderIds = []) => {
  await dispatchQueue.add(
    "dispatch-order",
    {
      orderId: orderId.toString(),
      excludedRiderIds,
    },
    {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 1000,
      },
      removeOnComplete: 100,
      removeOnFail: 500,
    }
  );
};

module.exports = { enqueueDispatch };
