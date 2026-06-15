import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 15
};

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { amount, receiptId, phoneNumber } = req.body;

    const errors = validateInput({ amount, receiptId }, ["amount", "receiptId"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: "Amount must be a positive number" });
    }

    // Mock order if no Razorpay keys
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(200).json({
        id: `order_mock_${Math.random().toString(36).substring(2, 11)}`,
        amount: numAmount * 100,
        currency: "INR",
        receipt: receiptId,
        notes: phoneNumber ? { phoneNumber } : {},
        status: "created",
        is_mock: true
      });
    }

    // Real Razorpay order creation
    try {
      const { default: Razorpay } = await import("razorpay");
      const razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
      });

      const options = {
        amount: numAmount * 100,
        currency: "INR",
        receipt: receiptId
      };

      if (phoneNumber) {
        options.notes = { phoneNumber };
      }

      const order = await razorpay.orders.create(options);
      res.status(200).json({ ...order, razorpay_key_id: process.env.RAZORPAY_KEY_ID });
    } catch (razorpayError) {
      console.error("Razorpay error:", razorpayError.message);
      handleError(res, razorpayError, "Failed to create payment order", 503);
    }
  } catch (error) {
    handleError(res, error, "Payment order creation failed");
  }
}
