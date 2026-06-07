import { readBookings, addBooking, getBooking } from "../backend/lib/bookingsStore.js";

export const config = {
  runtime: "nodejs"
};

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (!readBookings || !addBooking || !getBooking) {
    return res.status(503).json({ error: "Bookings service unavailable" });
  }

  if (req.method === "GET") {
    try {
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
    } catch (error) {
      console.error("GET bookings error:", error);
      return res.status(500).json({ error: "Failed to read bookings", details: error.message });
    }
  }

  if (req.method === "POST") {
    try {
      const booking = req.body;
      if (!booking || !booking.pnr) {
        return res.status(400).json({ error: "Booking data must include a PNR" });
      }
      const savedBooking = await addBooking(booking);
      return res.status(201).json(savedBooking);
    } catch (error) {
      console.error("POST bookings error:", error);
      return res.status(500).json({ error: "Failed to save booking", details: error.message });
    }
  }

  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}
