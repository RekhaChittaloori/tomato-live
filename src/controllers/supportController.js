
const mongoose = require("mongoose");
const Order = require("../models/Order");

const OLLAMA_URL =
  process.env.OLLAMA_URL || "http://127.0.0.1:11434";

const OLLAMA_MODEL =
  process.env.OLLAMA_MODEL || "llama3.2:3b";

// Classifies delivery progress using demo thresholds, not an SLA.
const classifyDelay = (status, elapsedMinutes) => {
  if (status === "DELIVERED") return "COMPLETED";
  if (status === "CANCELLED") return "CANCELLED";

  const thresholds = {
    PLACED: 10,
    ACCEPTED: 20,
    READY: 15,
    PICKED_UP: 45,
  };

  const threshold = thresholds[status];

  if (threshold === undefined) return "UNKNOWN";

  return elapsedMinutes > threshold
    ? "POSSIBLY_DELAYED"
    : "ON_TRACK";
};

// Our backend tool: fetches only the authenticated customer's order.
const getAuthorizedOrderData = async (orderId, customerId) => {
  const order = await Order.findOne({
    _id: orderId,
    customerId,
  }).select(
    "_id status paymentStatus total riderId createdAt updatedAt"
  );

  if (!order) {
    return null;
  }

  const elapsedMinutes = Math.max(
    0,
    Math.floor(
      (Date.now() - new Date(order.createdAt).getTime()) / 60000
    )
  );

  return {
    orderId: order._id.toString(),
    status: order.status,
    paymentStatus: order.paymentStatus,
    total: order.total,
    riderAssigned: Boolean(order.riderId),
    elapsedMinutes,
    delayClassification: classifyDelay(
      order.status,
      elapsedMinutes
    ),
    updatedAt: order.updatedAt,
  };
};

const askSupport = async (req, res) => {
  try {
    const { orderId, question } = req.validatedBody;

    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ORDER_ID" },
      });
    }

    if (req.user.role !== "customer") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN" },
      });
    }

    // Verify ownership before allowing the AI to access order data.
    const orderData = await getAuthorizedOrderData(
      orderId,
      req.user._id
    );

    if (!orderData) {
      return res.status(404).json({
        success: false,
        error: { code: "ORDER_NOT_FOUND" },
      });
    }

    // Tool definition exposed to the AI model.
    const tools = [
      {
        type: "function",
        function: {
          name: "get_authorized_order_data",
          description:
            "Retrieve verified order details for the authenticated customer.",
          parameters: {
            type: "object",
            properties: {},
            required: [],
            additionalProperties: false,
          },
        },
      },
    ];

    const messages = [
      {
        role: "system",
        content:
          "You are Tomato Live customer support. " +
          "You MUST call get_authorized_order_data before answering. " +
          "Never invent order status, payment information, delivery times, " +
          "or rider locations. Use only the returned order data. " +
          "Explain that delay classification is a demo estimate, not an SLA. " +
          "If the data does not answer the question, say so. " +
          "Keep answers friendly and concise.",
      },
      {
        role: "user",
        content: question,
      },
    ];

    // First AI request: ask the model to call our backend tool.
    const firstResponse = await fetch(
      `${OLLAMA_URL}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(120000),
        body: JSON.stringify({
          model: OLLAMA_MODEL,
          messages,
          tools,
          stream: false,
          keep_alive: "10m",
        }),
      }
    );

    if (!firstResponse.ok) {
      throw new Error(
        `Ollama returned HTTP ${firstResponse.status}`
      );
    }

    const firstResult = await firstResponse.json();

    const toolCalls = firstResult.message?.tool_calls || [];

    const toolCall = toolCalls.find(
      (call) =>
        call.function?.name === "get_authorized_order_data"
    );

    if (!toolCall) {
      return res.status(502).json({
        success: false,
        error: {
          code: "AI_TOOL_CALL_FAILED",
          message: "The AI could not retrieve order information.",
        },
      });
    }

    // Execute the requested tool on the server.
    // Never let the model choose another customer's order.
    const toolResult = await getAuthorizedOrderData(
      orderId,
      req.user._id
    );

    if (!toolResult) {
      return res.status(404).json({
        success: false,
        error: { code: "ORDER_NOT_FOUND" },
      });
    }

    // Give the actual tool result back to the model.
    const finalMessages = [
      ...messages,
      {
        role: "assistant",
        content: firstResult.message.content || "",
        tool_calls: [toolCall],
      },
      {
        role: "tool",
        tool_name: "get_authorized_order_data",
        content: JSON.stringify(toolResult),
      },
    ];

    // Second AI request: generate a grounded answer.
    const finalResponse = await fetch(
      `${OLLAMA_URL}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(120000),
        body: JSON.stringify({
          model: OLLAMA_MODEL,
          messages: finalMessages,
          tools,
          stream: false,
          keep_alive: "10m",
        }),
      }
    );

    if (!finalResponse.ok) {
      throw new Error(
        `Ollama returned HTTP ${finalResponse.status}`
      );
    }

    const finalResult = await finalResponse.json();
    const answer = finalResult.message?.content?.trim();

    if (!answer) {
      throw new Error("Ollama returned an empty answer");
    }

    return res.status(200).json({
      success: true,
      data: {
        orderId: toolResult.orderId,
        answer,
        status: toolResult.status,
        delayClassification: toolResult.delayClassification,
      },
    });
  } catch (error) {
    console.error("AI support error:", error.message);

    return res.status(502).json({
      success: false,
      error: {
        code: "AI_SUPPORT_FAILED",
        message: "Unable to process your support question.",
      },
    });
  }
};

module.exports = { askSupport };
