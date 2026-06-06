import "dotenv/config";
import express from "express";
import cors from "cors";
import { getAIResponse } from "./lib/aiAssistant.js";
import { predictETA } from "./lib/etaModel.js";
import { readBookings, addBooking, getBooking } from "./lib/bookingsStore.js";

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

const getPredictETAParams = (req) => {
  if (req.method === "GET") {
    return req.query;
  }
  return req.body || {};
};

app.get("/api/predict-eta", (req, res) => {
  try {
    const { distanceKm, hour, dayOfWeek, busClass } = getPredictETAParams(req);
    const result = predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to predict ETA" });
  }
});

app.post("/api/predict-eta", (req, res) => {
  try {
    const { distanceKm, hour, dayOfWeek, busClass } = getPredictETAParams(req);
    const result = predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to predict ETA" });
  }
});

app.get("/api/bookings", async (req, res) => {
  try {
    const bookings = await readBookings();
    res.json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to read bookings" });
  }
});

app.get("/api/bookings/:pnr", async (req, res) => {
  try {
    const booking = await getBooking(req.params.pnr);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }
    res.json(booking);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to read booking" });
  }
});

app.post("/api/bookings", async (req, res) => {
  try {
    const booking = req.body;
    if (!booking || !booking.pnr) {
      return res.status(400).json({ error: "Booking data must include a PNR" });
    }
    const savedBooking = await addBooking(booking);
    res.status(201).json(savedBooking);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to save booking" });
  }
});

app.get("/api/track/:pnr", async (req, res) => {
  try {
    const booking = await getBooking(req.params.pnr);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const routeWaypoints = Array.isArray(booking.waypoints) && booking.waypoints.length > 0
      ? booking.waypoints
      : [
          {
            name: booking.origin,
            lat: booking.originLat,
            lng: booking.originLng
          },
          {
            name: booking.destination,
            lat: booking.destinationLat,
            lng: booking.destinationLng
          }
        ];

    res.json({ booking, routeWaypoints, status: "on route" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to load tracking data" });
  }
});

app.listen(port, () => {
  console.log(`KSRTC backend listening on http://localhost:${port}`);
});
