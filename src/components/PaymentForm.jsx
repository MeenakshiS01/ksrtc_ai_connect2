import React, { useState } from 'react';

export default function PaymentForm({ fareAmount = 100, pnrString = 'PNR12345' }) {
    // State to hold the prototype passenger phone number
    const [phoneNumber, setPhoneNumber] = useState('');

    const handlePayment = async () => {
        if (!phoneNumber) {
            alert("Please enter a passenger phone number to proceed.");
            return;
        }

        try {
            // Send the phone number to your updated backend API
            const response = await fetch('/api/create-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: fareAmount,
                    receiptId: pnrString,
                    phoneNumber: phoneNumber // <-- Capturing prototype passenger phone
                })
            });

            const order = await response.json();
            console.log("Order created successfully:", order);

            // Note: Proceed with Razorpay checkout popup here using `order.id`
            alert(`Payment order created! Order ID: ${order.id}`);
        } catch (error) {
            console.error("Payment initiation failed", error);
        }
    };

    return (
        <div className="payment-container" style={{ padding: '20px', border: '1px solid #ccc', borderRadius: '8px', maxWidth: '400px' }}>
            <h3>Complete Your Booking</h3>

            <div style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', marginBottom: '5px' }}>Passenger Phone Number:</label>
                <input type="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+91 9999999999" required style={{ width: '100%', padding: '8px' }} />
            </div>

            <button onClick={handlePayment} style={{ padding: '10px 15px', backgroundColor: '#C62828', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>
                Pay INR {fareAmount}
            </button>
        </div>
    );
}