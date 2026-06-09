import { verifyPaymentSignature } from '../backend/lib/paymentService.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { orderId, paymentId, signature } = req.body;
        
        if (!orderId || !paymentId || !signature) {
            return res.status(400).json({ error: 'Missing required signature parameters' });
        }

        const isValid = verifyPaymentSignature(orderId, paymentId, signature);
        
        if (isValid) {
            return res.status(200).json({ success: true, message: 'Payment verified successfully' });
        } else {
            return res.status(400).json({ success: false, message: 'Invalid payment signature' });
        }
    } catch (error) {
        console.error('Error in verify-payment endpoint:', error);
        return res.status(500).json({ error: 'Failed to verify payment' });
    }
}
