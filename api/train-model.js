import { corsHeaders, handleOptions, rateLimitIP, handleError } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 30
};

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const mlServiceUrl = process.env.ML_SERVICE_URL;

  if (!mlServiceUrl) {
    return res.status(501).json({ error: "ML Service not configured" });
  }

  try {
    const mlResponse = await fetch(`${mlServiceUrl}/train-model`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(25000)
    });

    if (!mlResponse.ok) {
      return res.status(mlResponse.status).json({ error: "ML Service training failed" });
    }

    const data = await mlResponse.json();
    res.status(200).json(data);
  } catch (error) {
    if (error.name === "AbortError") {
      return res.status(504).json({ error: "ML Service request timeout" });
    }
    handleError(res, error, "Failed to trigger ML service retraining", 503);
  }
}
