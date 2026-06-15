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
 * Generates a Passenger Status Certificate PDF and pipes it to the HTTP response
 */
export async function generateTicketPDF(ticketData, res) {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    // Pipe the PDF directly to the Express response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Certificate-${ticketData.pnr}.pdf`);
    doc.pipe(res);

    // KERALA STATE ROAD TRANSPORT CORPORATION HEADER
    doc.rect(0, 0, 595.28, 120).fill('#C62828');

    doc.fillColor('#FFFFFF')
        .fontSize(24)
        .text('KERALA STATE ROAD TRANSPORT CORPORATION', 0, 40, { align: 'center', width: 595.28 });

    doc.fontSize(12)
        .text('PASSENGER STATUS CERTIFICATE', 0, 75, { align: 'center', width: 595.28, characterSpacing: 2 });

    doc.fillColor('#000000');
    doc.moveDown(4);

    // Generate QR Code Buffer
    const qrString = `CERT:${ticketData.pnr}|NAME:${ticketData.passengerName}|ROUTE:${ticketData.origin}-${ticketData.destination}|DATE:${ticketData.travelDate}`;
    const qrBuffer = await QRCode.toBuffer(qrString, { width: 100, margin: 1 });

    // Place QR Code in Top Right
    doc.image(qrBuffer, 445, 140, { width: 100 });

    // Certificate Details
    doc.fontSize(10).fillColor('#666666').text('CERTIFICATE ID / PNR NUMBER', 50, 140);
    doc.fontSize(14).fillColor('#000000').text(ticketData.pnr, 50, 155);

    const issueDate = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    doc.fontSize(10).fillColor('#666666').text('DATE OF ISSUE', 50, 180);
    doc.fontSize(12).fillColor('#000000').text(issueDate, 50, 195);

    doc.fontSize(10).fillColor('#666666').text('CURRENT STATUS', 50, 220);
    doc.fontSize(14).fillColor('#30D158').text('JOURNEY SCHEDULED & VERIFIED', 50, 235);

    doc.moveTo(50, 270).lineTo(545, 270).strokeColor('#E0E0E0').stroke();

    // Passenger & Trip Information Box
    doc.rect(50, 290, 495, 200).fillOpacity(0.02).fillAndStroke('#000000', '#E0E0E0');
    doc.fillOpacity(1);

    // Column 1
    doc.fontSize(10).fillColor('#666666').text('PASSENGER NAME', 70, 310);
    doc.fontSize(12).fillColor('#000000').text(ticketData.passengerName || 'N/A', 70, 325);

    doc.fontSize(10).fillColor('#666666').text('BOARDING POINT', 70, 360);
    doc.fontSize(12).fillColor('#000000').text(ticketData.origin || 'N/A', 70, 375);

    doc.fontSize(10).fillColor('#666666').text('TRAVEL DATE', 70, 410);
    doc.fontSize(12).fillColor('#000000').text(ticketData.travelDate || 'N/A', 70, 425);

    doc.fontSize(10).fillColor('#666666').text('AMOUNT PAID', 70, 460);
    doc.fontSize(12).fillColor('#000000').text(`INR ${ticketData.fare || '0'}`, 70, 475);

    // Column 2
    doc.fontSize(10).fillColor('#666666').text('PHONE NUMBER', 300, 310);
    doc.fontSize(12).fillColor('#000000').text(ticketData.phoneNumber || 'Verified', 300, 325);

    doc.fontSize(10).fillColor('#666666').text('DESTINATION', 300, 360);
    doc.fontSize(12).fillColor('#000000').text(ticketData.destination || 'N/A', 300, 375);

    doc.fontSize(10).fillColor('#666666').text('BUS NUMBER / CLASS', 300, 410);
    doc.fontSize(12).fillColor('#000000').text(`${ticketData.busNumber || 'KL-15-XXXX'} | ${ticketData.busName || 'KSRTC AI Connect'}`, 300, 425);

    // Footer
    doc.moveTo(50, 720).lineTo(545, 720).strokeColor('#E0E0E0').stroke();
    doc.fontSize(9).fillColor('#999999').text('This is a digitally generated Passenger Status Certificate from the KSRTC AI Connect platform. It serves as an official travel document when accompanied by a valid Government ID.', 50, 740, { width: 495, align: 'center' });

    doc.end();
}
