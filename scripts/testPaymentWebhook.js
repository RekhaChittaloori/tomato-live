
require("dotenv").config();
const crypto = require("crypto");

const testWebhook = async () => {
  const secret = process.env.WEBHOOK_SECRET;

  if (!secret) {
    throw new Error("WEBHOOK_SECRET is missing from .env");
  }

  const timestamp = Math.floor(Date.now() / 1000).toString();

const payload = {
  id: "evt_test_payment_002",
  type: "payment.succeeded",
  data: {
    order_id: "6b2ea1bd69a7a65096961980",
    amount: 540
  }
};

  // Keep the exact JSON string used to calculate the signature.
  const rawBody = JSON.stringify(payload);

  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const headers = {
    "Content-Type": "application/json",
    "X-Signature": `t=${timestamp},v1=${signature}`
  };

  // First request: should process payment.
  const first = await fetch(
    "http://localhost:5000/api/payments/webhook",
    { method: "POST", headers, body: rawBody }
  );

  console.log("First request:", first.status, await first.json());

  // Second request: same event, should be treated as duplicate.
  const second = await fetch(
    "http://localhost:5000/api/payments/webhook",
    { method: "POST", headers, body: rawBody }
  );

  console.log("Second request:", second.status, await second.json());
};

testWebhook().catch(console.error);
