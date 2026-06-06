let predictETA;
try {
  const module = await import("../backend/lib/etaModel.js");
  predictETA = module.predictETA;
} catch (err) {
  console.warn("ETA Model module not available:", err.message);
}

export const config = {
  runtime: "nodejs"
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const params = req.method === "POST" ? req.body : req.query;
  const { distanceKm, hour, dayOfWeek, busClass } = params || {};

  if (!distanceKm) {
    return res.status(400).json({ error: "distanceKm is required" });
  }

  if (!predictETA) {
    return res.status(503).json({ error: "ETA service unavailable" });
  }

  try {
    const result = predictETA({ distanceKm, hour, dayOfWeek, busClass });
    return res.status(200).json(result);
  } catch (error) {
    console.error("ETA error:", error);
    return res.status(500).json({ error: "ETA prediction failed", details: error.message });
  }
}
