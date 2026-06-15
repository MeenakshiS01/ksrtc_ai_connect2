import { predictETA } from "./lib/etaModel.js";
import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 10
};

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  if (!["GET", "POST"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const params = req.method === "POST" ? req.body : req.query;
    const { distanceKm, hour, dayOfWeek, busClass } = params || {};

    const errors = validateInput({ distanceKm }, ["distanceKm"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    const result = await predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.status(200).json(result);
  } catch (error) {
    handleError(res, error, "ETA prediction failed");
  }
}
