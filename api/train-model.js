export const config = {
  runtime: "nodejs"
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const mlServiceUrl = process.env.ML_SERVICE_URL;
  if (!mlServiceUrl) {
    return res.status(501).json({ error: "ML Service not configured. Cannot retrain." });
  }

  try {
    const response = await fetch(`${mlServiceUrl}/train-model`, {
      method: "POST"
    });
    
    if (response.ok) {
      const data = await response.json();
      return res.status(200).json(data);
    } else {
      return res.status(response.status).json({ error: "ML Service training failed" });
    }
  } catch (error) {
    console.error("Failed to trigger ML service retraining:", error.message);
    return res.status(500).json({ error: "Failed to connect to ML Service", details: error.message });
  }
}
