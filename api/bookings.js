import { readBookings, addBooking, getBooking } from "./lib/mongoDb.js";
import { corsHeaders, handleOptions, rateLimitIP, handleError, validateInput } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 10
};

export default async function handler(req, res) {
  corsHeaders(res);

  if (handleOptions(req, res)) return;
  if (!rateLimitIP(req, res)) return;

  try {
    if (req.method === "GET") {
      const { pnr } = req.query || {};
      
      if (pnr) {
        const booking = await getBooking(pnr);
        if (!booking) {
          return res.status(404).json({ error: "Booking not found" });
        }
        return res.status(200).json(booking);
      }

      const bookings = await readBookings();
      return res.status(200).json(bookings);
    }

    if (req.method === "POST") {
      const booking = req.body;
      
      const errors = validateInput(booking, ["pnr"]);
      if (errors) {
        return res.status(400).json({ error: "Validation failed", details: errors });
      }

      const savedBooking = await addBooking(booking);
      return res.status(201).json(savedBooking);
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    handleError(res, error, "Bookings request failed");
  }
}
