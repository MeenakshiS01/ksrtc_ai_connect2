import { createPaymentOrder } from '../backend/lib/paymentService.js';

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { amount, receiptId, phoneNumber } = req.body;

        if (!amount || !receiptId) {
            return res.status(400).json({ error: 'Amount and receiptId are required' });
        }

        const order = await createPaymentOrder(amount, receiptId, phoneNumber);

        return res.status(200).json(order);
    } catch (error) {
        console.error('Error in create-order endpoint:', error);
        return res.status(500).json({ error: 'Failed to create payment order' });
    }
}
