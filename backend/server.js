import "dotenv/config";
import express from "express";
import cors from "cors";
import { getAIResponse } from "./lib/aiAssistant.js";
import { predictETA } from "./lib/etaModel.js";
import { readBookings, addBooking, getBooking, getDbStatus } from "./lib/bookingsStore.js";
import { generateTicketPDF } from "../ticketService.js";

const app = express();
const port = process.env.PORT || 4000;

// Rate limiting middleware: max 120 requests per minute per IP
const ipRequestCounts = new Map();
setInterval(() => ipRequestCounts.clear(), 60000); // Clear every minute

const rateLimiter = (req, res, next) => {
  const ip = req.ip || req.headers["x-forwarded-for"] || req.socket.remoteAddress;
  const currentCount = ipRequestCounts.get(ip) || 0;
  if (currentCount >= 120) {
    return res.status(429).json({ error: "Too many requests. Please try again later." });
  }
  ipRequestCounts.set(ip, currentCount + 1);
  next();
};

app.use(cors());
app.use(express.json());
app.use(rateLimiter);

// Incoming request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

app.get("/api/ping", (req, res) => {
  res.json({ status: "ok", service: "KSRTC AI backend" });
});

app.get("/api/health", async (req, res) => {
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

  const overallStatus = dbStatus === "connected" && (mlServiceStatus === "healthy" || mlServiceStatus === "not_configured")
    ? "healthy"
    : "degraded";

  res.json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
      mlService: mlServiceStatus
    }
  });
});

app.post("/api/assistant", async (req, res) => {
  try {
    const { query, lang, thinkMode } = req.body || {};
    const result = await getAIResponse({ query, lang, thinkMode });
    res.json(result);
  } catch (error) {
    console.error("Assistant error:", error);
    res.status(500).json({ error: "Failed to process assistant request" });
  }
});

const getPredictETAParams = (req) => {
  if (req.method === "GET") {
    return req.query;
  }
  return req.body || {};
};

app.get("/api/predict-eta", async (req, res) => {
  try {
    const { distanceKm, hour, dayOfWeek, busClass } = getPredictETAParams(req);
    const result = await predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.json(result);
  } catch (error) {
    console.error("Predict ETA error:", error);
    res.status(500).json({ error: "Failed to predict ETA" });
  }
});

app.post("/api/predict-eta", async (req, res) => {
  try {
    const { distanceKm, hour, dayOfWeek, busClass } = getPredictETAParams(req);
    const result = await predictETA({ distanceKm, hour, dayOfWeek, busClass });
    res.json(result);
  } catch (error) {
    console.error("Predict ETA error:", error);
    res.status(500).json({ error: "Failed to predict ETA" });
  }
});

app.get("/api/bookings", async (req, res) => {
  try {
    const bookings = await readBookings();
    res.json(bookings);
  } catch (error) {
    console.error("Read bookings error:", error);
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
    console.error("Read booking error:", error);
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
    console.error("Save booking error:", error);
    res.status(500).json({ error: "Failed to save booking" });
  }
});

app.get("/api/track/:pnr", async (req, res) => {
  try {
    const booking = await getBooking(req.params.pnr);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    // Include the prototype KL-15 bus number assignment
    if (!booking.busNumber) {
      booking.busNumber = `KL-15-${Math.floor(1000 + Math.random() * 9000)}`;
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
    console.error("Load tracking error:", error);
    res.status(500).json({ error: "Failed to load tracking data" });
  }
});

// Retraining trigger endpoint
app.post("/api/train-model", async (req, res) => {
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
      res.json(data);
    } else {
      res.status(response.status).json({ error: "ML Service training failed" });
    }
  } catch (error) {
    console.error("Failed to trigger ML service retraining:", error.message);
    res.status(500).json({ error: "Failed to connect to ML Service" });
  }
});

// PDF Ticket Download endpoint
app.get("/api/download-ticket", async (req, res) => {
  try {
    const defaultBusNumber = `KL-15-${Math.floor(1000 + Math.random() * 9000)}`;
    const ticketData = {
      pnr: req.query.pnr || "UNKNOWN",
      passengerName: req.query.passengerName || "Passenger",
      phoneNumber: req.query.phoneNumber || "N/A",
      origin: req.query.origin || "Origin",
      destination: req.query.destination || "Destination",
      travelDate: req.query.travelDate || new Date().toISOString(),
      fare: req.query.fare || "0",
      busNumber: req.query.busNumber || defaultBusNumber,
      busName: req.query.busName || "KSRTC AI Connect"
    };

    await generateTicketPDF(ticketData, res);
  } catch (error) {
    console.error("PDF generation error:", error);
    res.status(500).json({ error: "Failed to generate PDF ticket", details: error.message });
  }
});

// Lost & Found Report Submission endpoint
app.post("/api/lost-found-report", async (req, res) => {
  try {
    const { title, description, busNo, dateLost, contact, photoUrl, type } = req.body;

    // Validate required fields
    if (!title || !busNo || !contact) {
      return res.status(400).json({ error: "Missing required fields: title, busNo, contact" });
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
      timestamp: new Date().toISOString(),
      ipAddress: req.ip || req.headers["x-forwarded-for"] || "unknown"
    };

    // TODO: Save to MongoDB
    // const db = await getMongoDb();
    // await db.collection("lost_found_reports").insertOne(payload);

    // TODO: Send email notification to admin@ksrtc.in
    console.log(`✅ Lost & Found Report [${reportId}] - ${type}: ${title}`);
    console.log(`   Bus: ${busNo}, Contact: ${contact}, Date: ${dateLost}`);

    res.json({
      success: true,
      message: `${type} item report submitted successfully`,
      ...payload
    });
  } catch (error) {
    console.error("Lost/Found report error:", error);
    res.status(500).json({ 
      error: "Failed to process report",
      details: error.message 
    });
  }
});

app.listen(port, () => {
  console.log(`KSRTC backend listening on http://localhost:${port}`);
});
