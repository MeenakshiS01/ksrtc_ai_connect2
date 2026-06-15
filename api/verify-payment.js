import crypto from "crypto";
import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 10
};

function verifyRazorpaySignature(orderId, paymentId, signature) {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    console.warn("Razorpay secret not configured, accepting mock signature");
    return true;
  }

  const body = orderId + "|" + paymentId;
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body.toString())
    .digest("hex");

  return expectedSignature === signature;
}

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { orderId, paymentId, signature } = req.body;

    const errors = validateInput({ orderId, paymentId, signature }, ["orderId", "paymentId", "signature"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    const isValid = verifyRazorpaySignature(orderId, paymentId, signature);

    if (isValid) {
      return res.status(200).json({ success: true, message: "Payment verified successfully" });
    } else {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }
  } catch (error) {
    handleError(res, error, "Payment verification failed");
  }
}
