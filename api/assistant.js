let getAIResponse;
try {
  const module = await import("../backend/lib/aiAssistant.js");
  getAIResponse = module.getAIResponse;
} catch (err) {
  console.warn("AI Assistant module not available:", err.message);
}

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

  try {
    const { query, lang, thinkMode } = req.body || {};
    
    if (!query) {
      return res.status(400).json({ error: "query parameter is required" });
    }

    if (!getAIResponse) {
      return res.status(503).json({ error: "AI service unavailable" });
    }

    const result = await getAIResponse({ query, lang, thinkMode });
    return res.status(200).json(result);
  } catch (error) {
    console.error("Assistant error:", error);
    return res.status(500).json({ error: "AI assistant request failed", details: error.message });
  }
}
