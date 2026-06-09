import { getBooking } from "../backend/lib/bookingsStore.js";

export const config = {
  runtime: "nodejs"
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!getBooking) {
    return res.status(503).json({ error: "Bookings service unavailable" });
  }

  try {
    const { pnr } = req.query || {};
    if (!pnr) {
      return res.status(400).json({ error: "PNR parameter is required" });
    }

    const booking = await getBooking(pnr);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    // Add the prototype bus number (KL-15-...) if missing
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

    return res.status(200).json({ booking, routeWaypoints, status: "on route" });
  } catch (error) {
    console.error("Track booking error:", error);
    return res.status(500).json({ error: "Failed to track booking", details: error.message });
  }
}
