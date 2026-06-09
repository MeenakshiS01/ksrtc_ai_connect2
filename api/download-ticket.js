import { generateTicketPDF } from '../ticketService.js';

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        // Automatically generate a prototype KL-15 KSRTC bus number if none is provided
        const defaultBusNumber = `KL-15-${Math.floor(1000 + Math.random() * 9000)}`;
        const ticketData = {
            pnr: req.query.pnr || 'Unknown',
            passengerName: req.query.passengerName || 'Unknown',
            phoneNumber: req.query.phoneNumber || 'N/A',
            origin: req.query.origin || 'Unknown',
            destination: req.query.destination || 'Unknown',
            travelDate: req.query.travelDate || new Date().toISOString(),
            fare: req.query.fare || '0',
            busNumber: req.query.busNumber || defaultBusNumber,
            busName: req.query.busName || 'KSRTC AI Connect'
        };

        await generateTicketPDF(ticketData, res);
    } catch (error) {
        console.error('Error generating PDF:', error);
        res.status(500).json({ error: 'Failed to generate PDF ticket' });
    }
}
