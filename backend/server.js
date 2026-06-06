import "dotenv/config";
import express from "express";
import cors from "cors";
import { getAIResponse } from "./lib/aiAssistant.js";
import { predictETA } from "./lib/etaModel.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

app.get("/api/ping", (req, res) => {
  res.json({ status: "ok", service: "KSRTC AI backend" });
});

app.post("/api/assistant", async (req, res) => {
  try {
    const { query, lang, thinkMode } = req.body || {};
    const result = await getAIResponse({ query, lang, thinkMode });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to process assistant request" });
  }
});

app.get("/api/predict-eta", (req, res) => {
  try {
    const { distanceKm, hour, dayOfWeek, busClass } = req.query;
    const result = predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to predict ETA" });
  }
});

app.listen(port, () => {
  console.log(`KSRTC backend listening on http://localhost:${port}`);
});
