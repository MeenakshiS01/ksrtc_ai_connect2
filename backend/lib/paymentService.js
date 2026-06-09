import Razorpay from 'razorpay';
import crypto from 'crypto';

// Initialize the Razorpay instance if keys are present, otherwise use placeholder to avoid constructor validation error
const hasKeys = !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || 'dummy_id',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret',
});

/**
 * Creates a new Razorpay order.
 * @param {number} amount - Amount in INR (will be converted to paise internally)
 * @param {string} receiptId - A unique identifier for the transaction (e.g., PNR or Booking ID)
 * @param {string} [phoneNumber] - Optional passenger phone number for the prototype option
 * @returns {Promise<Object>} The Razorpay order object
 */
export async function createPaymentOrder(amount, receiptId, phoneNumber = null) {
    if (!hasKeys) {
        console.warn("Razorpay keys are not configured. Returning a mock order object for prototype.");
        return {
            id: `order_mock_${Math.random().toString(36).substring(2, 11)}`,
            amount: amount * 100,
            currency: "INR",
            receipt: receiptId,
            notes: phoneNumber ? { phoneNumber } : {},
            status: "created",
            is_mock: true
        };
    }

    try {
        const options = {
            amount: amount * 100, // Razorpay expects the amount in the smallest currency sub-unit (paise)
            currency: "INR",
            receipt: receiptId,
        };

        if (phoneNumber) {
            options.notes = { phoneNumber };
        }

        const order = await razorpay.orders.create(options);
        return order;
    } catch (error) {
        console.error("Error creating Razorpay order:", error);
        throw error;
    }
}

/**
 * Verifies the Razorpay payment signature to ensure transaction authenticity.
 * @param {string} orderId - The order ID returned during creation
 * @param {string} paymentId - The payment ID returned by the frontend checkout
 * @param {string} signature - The signature returned by the frontend checkout
 */
export function verifyPaymentSignature(orderId, paymentId, signature) {
    if (!hasKeys) {
        console.warn("Razorpay secret not configured. Verification successful for mock signature.");
        return true;
    }
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const body = orderId + "|" + paymentId;

    const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(body.toString())
        .digest("hex");

    return expectedSignature === signature;
}