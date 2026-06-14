import { getBooking } from "./lib/mongoDb.js";
import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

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
    const { pnr } = req.query || {};
    
    const errors = validateInput({ pnr }, ["pnr"]);
    if (errors) {
      return res.status(400).json({ error: "Validation failed", details: errors });
    }

    const booking = await getBooking(pnr);
    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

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

    res.status(200).json({ booking, routeWaypoints, status: "on route" });
  } catch (error) {
    handleError(res, error, "Failed to track booking");
  }
}
