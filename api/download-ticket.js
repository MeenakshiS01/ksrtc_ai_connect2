import { generateTicketPDF } from '../ticketService.js';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const ticketData = {
            pnr: req.query.pnr || 'Unknown',
            passengerName: req.query.passengerName || 'Unknown',
            origin: req.query.origin || 'Unknown',
            destination: req.query.destination || 'Unknown',
            travelDate: req.query.travelDate || new Date().toISOString(),
            fare: req.query.fare || '0'
        };

        await generateTicketPDF(ticketData, res);
    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).json({ error: 'Failed to generate PDF ticket' });
    }
}
