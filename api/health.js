import { corsHeaders, handleOptions, rateLimitIP } from "./lib/middleware.js";
import { getDbStatus } from "./lib/mongoDb.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 10
};

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const dbStatus = await getDbStatus();

    let mlServiceStatus = "not_configured";
    const mlServiceUrl = process.env.ML_SERVICE_URL;
    if (mlServiceUrl) {
      try {
        const mlResponse = await fetch(`${mlServiceUrl}/health`, { signal: AbortSignal.timeout(2000) });
        if (mlResponse.ok) {
          const mlData = await mlResponse.json();
          mlServiceStatus = mlData.status === "healthy" ? "healthy" : "degraded";
        } else {
          mlServiceStatus = "unhealthy";
        }
      } catch (err) {
        mlServiceStatus = "unreachable";
      }
    }

    const overallStatus = 
      dbStatus === "connected" && 
      (mlServiceStatus === "healthy" || mlServiceStatus === "not_configured")
        ? "healthy"
        : "degraded";

    res.status(200).json({
      status: overallStatus,
      timestamp: new Date().toISOString(),
      services: {
        database: dbStatus,
        mlService: mlServiceStatus,
        api: "operational"
      }
    });
  } catch (error) {
    console.error("Health check error:", error);
    res.status(503).json({
      status: "degraded",
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
}
