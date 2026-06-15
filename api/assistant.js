import { getAIResponse } from "./lib/aiHelper.js";
import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 10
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
    const { query, lang = "EN", thinkMode = false } = req.body || {};

    const errors = validateInput({ query }, ["query"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    const result = await getAIResponse({ query, lang, thinkMode });
    res.status(200).json(result);
  } catch (error) {
    handleError(res, error, "AI assistant request failed");
  }
}
