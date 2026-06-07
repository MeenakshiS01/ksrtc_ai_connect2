import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

/**
 * Generates a base64 Data URI QR Code containing the ticket details.
 */
export async function generateTicketQR(ticketData) {
    try {
        const qrString = JSON.stringify({
            pnr: ticketData.pnr,
            passenger: ticketData.passengerName,
            route: `${ticketData.origin} to ${ticketData.destination}`,
            date: ticketData.travelDate,
            fare: ticketData.fare
        });

        return await QRCode.toDataURL(qrString);
    } catch (error) {
        console.error("Failed to generate QR Code:", error);
        throw error;
    }
}

/**
 * Generates a PDF ticket and pipes it to the HTTP response
 */
export async function generateTicketPDF(ticketData, res) {
    const doc = new PDFDocument({ margin: 50 });

    // Pipe the PDF directly to the Express response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=ticket-${ticketData.pnr}.pdf`);
    doc.pipe(res);

    // Header
    doc.fontSize(20).text('KSRTC AI Connect - E-Ticket', { align: 'center' });
    doc.moveDown();

    // Ticket Details
    doc.fontSize(12).text(`PNR Number: ${ticketData.pnr}`);
    doc.text(`Passenger Name: ${ticketData.passengerName}`);
    doc.text(`Route: ${ticketData.origin} -> ${ticketData.destination}`);
    doc.text(`Travel Date: ${new Date(ticketData.travelDate).toLocaleDateString()}`);
    doc.text(`Total Paid: ₹${ticketData.fare}`);
    doc.moveDown();

    doc.end();
}