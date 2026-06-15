import { corsHeaders, handleOptions, rateLimitIP, handleError } from "./lib/middleware.js";

export const config = {
  runtime: "nodejs",
  maxDuration: 30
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
    const { generateTicketPDF } = await import("./lib/ticketService.js");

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
    handleError(res, error, "Failed to generate PDF ticket", 500);
  }
}
