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
    const { title, description, busNo, dateLost, contact, photoUrl, type } = req.body || {};

    const errors = validateInput({ title, busNo, contact }, ["title", "busNo", "contact"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    if (!["Lost", "Found"].includes(type)) {
      return res.status(400).json({ error: "Invalid type. Must be 'Lost' or 'Found'" });
    }

    // Generate report ID
    const reportId = (type === "Found" ? "FD" : "LF") + Math.floor(1000 + Math.random() * 9000);

    // Create payload
    const payload = {
      id: reportId,
      title,
      description: description || "",
      busNo,
      dateLost: dateLost || new Date().toISOString().split("T")[0],
      contact,
      photoUrl: photoUrl || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=120&auto=format&fit=crop&q=60",
      type,
      status: "Submitted",
      timestamp: new Date().toISOString()
    };

    console.log(`✅ Lost & Found Report [${reportId}] - ${type}: ${title}`);

    res.status(200).json({
      success: true,
      message: `${type} item report submitted successfully`,
      ...payload
    });
  } catch (error) {
    handleError(res, error, "Failed to process Lost/Found report");
  }
}
