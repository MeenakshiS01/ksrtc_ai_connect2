# KSRTC AI Connect - Developer Guide

## 👨‍💻 Getting Started as a Developer

### Prerequisites
- Node.js v18 or higher
- npm v10+
- Git
- MongoDB (local or Atlas)
- Google Cloud Platform account with Maps API enabled
- Basic knowledge of React and Express.js

### Initial Setup (5 minutes)

```bash
# 1. Clone repository
git clone https://github.com/MeenakshiS01/ksrtc_ai_connect2.git
cd ksrtc-ai-connect

# 2. Install dependencies
npm run setup

# 3. Create environment file
cp .env.example .env.local

# 4. Edit .env.local with your API keys
nano .env.local

# 5. Start development servers
# Terminal 1:
npm run dev

# Terminal 2:
npm run backend:dev

# Terminal 3 (Optional - for MongoDB):
docker run -d -p 27017:27017 mongo:6.0
```

Visit: http://localhost:5173

---

## 🗂️ Project Navigation

### Frontend Structure

```
src/
├── App.jsx                    # Main app component (main entry)
├── components/                # Reusable React components
│   ├── JourneyPlanner.jsx    # ✅ Journey booking interface
│   ├── LiveTracker.jsx        # ✅ Real-time bus tracking
│   ├── FoodStopMap.jsx        # ✅ Food delivery zones
│   ├── StudentConcession.jsx  # ✅ Student pass system
│   ├── SOSButton.jsx          # ✅ Emergency SOS
│   ├── AdminDashboard.jsx     # ✅ Admin panel (PIN: ksrtc2025)
│   ├── ParkingReservation.jsx # ✅ Parking booking
│   ├── QRScanner.jsx          # ✅ QR code reader
│   ├── LostFound.jsx          # ✅ Lost & found portal
│   ├── DepotFinder.jsx        # ✅ Depot search
│   ├── KuttanAI.jsx           # ✅ AI chatbot
│   ├── JourneyFeedback.jsx    # ✅ Rating system
│   └── KSRTCMap.jsx           # ✅ Base map component
├── hooks/                     # Custom React hooks
│   ├── useKSRTCTracker.js    # Live tracking logic
│   └── useDirectionsRoute.js # Route calculation logic
├── data/                      # Static data
│   └── depotData.js          # Depot information
├── api.js                     # Centralized API client
├── i18n.jsx                   # Internationalization setup
└── App.css                    # Global styles
```

### Backend Structure

```
backend/
├── server.js                  # Express.js entry point
├── lib/
│   ├── aiAssistant.js        # AI integration (OpenAI/Gemini)
│   ├── bookingsStore.js      # Booking database operations
│   ├── etaModel.js           # ETA prediction logic
│   ├── fareCalculator.js     # Fare calculation with peak pricing
│   └── paymentService.js     # Payment processing
└── package.json              # Backend dependencies

api/
├── download-ticket.js        # PDF + QR generation
├── assistant.js              # AI chat endpoint
├── bookings.js               # Booking CRUD
├── track.js                  # Bus tracking endpoint
├── predict-eta.js            # ETA prediction
├── create-order.js           # Payment order creation
├── verify-payment.js         # Payment verification
├── health.js                 # Health check
└── lib/
    ├── middleware.js         # CORS, rate limiting
    ├── mongoDb.js            # MongoDB client
    └── aiHelper.js           # AI utilities
```

---

## 💡 Key Implementation Details

### 1. Component Communication

#### Parent-to-Child (Props)
```jsx
// Parent
<JourneyPlanner onBookingComplete={handleSuccess} />

// Child
function JourneyPlanner({ onBookingComplete }) {
  const handleSubmit = async (data) => {
    // ... booking logic
    onBookingComplete(bookingData);
  };
}
```

#### Global State (localStorage)
```jsx
// Store data
localStorage.setItem("ksrtc_bookings", JSON.stringify(bookings));

// Retrieve data
const saved = JSON.parse(localStorage.getItem("ksrtc_bookings") || "[]");
```

#### API Communication
```jsx
// src/api.js - Centralized API client
import { api } from "./api";

const booking = await api.createBooking({
  pnr: "KSR001",
  passengerName: "John Doe",
  // ... other fields
});
```

### 2. Fare Calculation

```javascript
// backend/lib/fareCalculator.js
function calculateFare(basePrice, isFestiveWeekend, isOffPeak) {
  let fare = basePrice;
  
  if (isFestiveWeekend) {
    fare *= 1.20;  // +20% surcharge
  }
  
  if (isOffPeak) {
    fare *= 0.85;  // -15% discount
  }
  
  return Math.round(fare);
}
```

### 3. ETA Prediction

```javascript
// backend/lib/etaModel.js
function predictETA(distanceKm, hour, dayOfWeek, busClass) {
  const baseTimePerKm = {
    fast: 0.9,
    regular: 1.2,
    luxury: 1.0
  };
  
  let estimatedMinutes = distanceKm * baseTimePerKm[busClass];
  
  // Peak hour adjustment (9-11am, 5-8pm)
  if ((hour >= 9 && hour <= 11) || (hour >= 17 && hour <= 20)) {
    estimatedMinutes *= 1.3;
  }
  
  // Weekend adjustment
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    estimatedMinutes *= 1.1;
  }
  
  return Math.ceil(estimatedMinutes);
}
```

### 4. Real-time Tracking

```jsx
// src/hooks/useKSRTCTracker.js
import { useEffect, useState } from "react";
import { api } from "../api";

export function useKSRTCTracker(pnr) {
  const [tracking, setTracking] = useState(null);
  
  useEffect(() => {
    // Poll every 5 seconds
    const interval = setInterval(async () => {
      const data = await api.trackBus(pnr);
      setTracking(data);
    }, 5000);
    
    return () => clearInterval(interval);
  }, [pnr]);
  
  return tracking;
}
```

### 5. QR + PDF Generation

```javascript
// ticketService.js
import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

async function generateTicketPDF(ticketData, res) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  
  // Header
  doc.rect(0, 0, 595.28, 120).fill('#C62828');
  doc.fillColor('#FFFFFF')
    .fontSize(24)
    .text('KERALA STATE ROAD TRANSPORT CORPORATION', 0, 40, { align: 'center', width: 595.28 });
  
  // Generate QR Code
  const qrString = JSON.stringify({
    pnr: ticketData.pnr,
    passenger: ticketData.passengerName,
    route: `${ticketData.origin} to ${ticketData.destination}`,
    date: ticketData.travelDate,
    fare: ticketData.fare
  });
  
  const qrBuffer = await QRCode.toBuffer(qrString, { width: 100, margin: 1 });
  doc.image(qrBuffer, 445, 140, { width: 100 });
  
  // Ticket details
  doc.fontSize(14).fillColor('#000000').text(ticketData.pnr, 50, 155);
  // ... more content
  
  doc.end();
}
```

---

## 🐛 Debugging Tips

### Chrome DevTools
```
F12 → Console tab
- Check for API errors
- Verify localStorage data
- Monitor network requests
```

### Backend Logging
```
npm run backend:dev
- Console logs all requests
- Error stack traces
- Database operations
```

### API Testing with curl
```bash
# Test booking creation
curl -X POST http://localhost:4000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "pnr": "DEBUG001",
    "passengerName": "Test User",
    "origin": "Kochi",
    "destination": "TVM"
  }'

# Test tracking
curl http://localhost:4000/api/track/KSR001

# Test ETA
curl "http://localhost:4000/api/predict-eta?distanceKm=50&hour=14&dayOfWeek=3&busClass=fast"
```

### MongoDB Debugging
```bash
# Connect to MongoDB
mongosh mongodb://localhost:27017/ksrtc

# Show all bookings
db.bookings.find()

# Find specific booking
db.bookings.findOne({ pnr: "KSR001" })

# Update booking status
db.bookings.updateOne(
  { pnr: "KSR001" },
  { $set: { status: "completed" } }
)
```

---

## 🔄 Common Workflows

### Adding a New Component

1. **Create component file**
   ```bash
   touch src/components/MyNewFeature.jsx
   ```

2. **Implement component**
   ```jsx
   import React, { useState } from "react";
   
   export default function MyNewFeature() {
     const [data, setData] = useState(null);
     
     return (
       <div className="feature-container">
         {/* Your UI here */}
       </div>
     );
   }
   ```

3. **Add to App.jsx**
   ```jsx
   import MyNewFeature from "./components/MyNewFeature";
   
   // In App.jsx
   case "myfeature":
     return <MyNewFeature />;
   ```

4. **Add navigation button**
   ```jsx
   <button onClick={() => setActiveTab("myfeature")}>
     My Feature
   </button>
   ```

### Adding a New API Endpoint

1. **Create handler in backend**
   ```javascript
   // backend/lib/myFeature.js
   export async function getMyData(param) {
     // Logic here
     return result;
   }
   ```

2. **Add route in server.js**
   ```javascript
   app.get("/api/myfeature/:id", async (req, res) => {
     try {
       const result = await getMyData(req.params.id);
       res.json(result);
     } catch (error) {
       res.status(500).json({ error: error.message });
     }
   });
   ```

3. **Use in frontend**
   ```jsx
   const response = await fetch("/api/myfeature/123");
   const data = await response.json();
   ```

### Connecting to MongoDB Atlas

1. **Get connection string**
   - Go to MongoDB Atlas dashboard
   - Click "Connect"
   - Copy connection string

2. **Add to .env.local**
   ```env
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/ksrtc?retryWrites=true&w=majority
   ```

3. **Test connection**
   ```bash
   npm run backend:dev
   # Check console for "Connected to MongoDB"
   ```

---

## 📚 External Resources

### Google Maps
- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript)
- [Directions API](https://developers.google.com/maps/documentation/directions)
- [Places API](https://developers.google.com/maps/documentation/places)
- [Geocoding API](https://developers.google.com/maps/documentation/geocoding)

### Payment Gateway
- [Razorpay Documentation](https://razorpay.com/docs/)
- [Razorpay Orders API](https://razorpay.com/docs/api/orders/)
- [Razorpay Payments API](https://razorpay.com/docs/api/payments/)

### AI APIs
- [OpenAI API](https://openai.com/api/)
- [Google Gemini API](https://ai.google.dev/)

### Node.js & Express
- [Express.js Guide](https://expressjs.com/)
- [MongoDB Node Driver](https://www.mongodb.com/docs/drivers/node/)
- [Mongoose ODM](https://mongoosejs.com/)

---

## 🚀 Development Workflow

### Branch Strategy
```bash
# Create feature branch
git checkout -b feature/journey-planner

# Make changes
git add .
git commit -m "feat: improve journey planner UI"

# Push to remote
git push origin feature/journey-planner

# Create pull request on GitHub
```

### Before Committing
```bash
# Run linter
npm run lint

# Fix linting issues
npm run lint -- --fix

# Test locally
npm run dev
npm run backend:dev
```

### Deployment Checklist
- [ ] All features tested locally
- [ ] No console errors
- [ ] Environment variables set
- [ ] Database migrations done
- [ ] API endpoints verified
- [ ] Mobile responsiveness checked
- [ ] Performance optimized
- [ ] Security reviewed

---

## 📊 Code Quality Standards

### ESLint Rules
```javascript
// Enabled in .eslintrc.js
- no-unused-vars
- no-console (warnings)
- prefer-const
- no-var
```

### Component Best Practices
```jsx
// ✅ Good: Use hooks
function MyComponent() {
  const [state, setState] = useState(null);
  
  useEffect(() => {
    // Initialize
  }, []);
  
  return <div>{state}</div>;
}

// ❌ Bad: Class components
class MyComponent extends React.Component { }
```

### API Naming Convention
```javascript
// ✅ Good: RESTful
GET    /api/bookings          # List all
POST   /api/bookings          # Create
GET    /api/bookings/:id      # Get one
PUT    /api/bookings/:id      # Update
DELETE /api/bookings/:id      # Delete

// ❌ Bad: Non-RESTful
GET    /api/getBooking
POST   /api/createBooking
```

---

## 🆘 Troubleshooting

### "Cannot find module 'express'"
```bash
cd backend && npm install
```

### "EADDRINUSE: address already in use :::5173"
```bash
# Port 5173 already in use
# Kill the process
lsof -i :5173
kill -9 <PID>
```

### "MongoDB connection refused"
```bash
# Start MongoDB
docker run -d -p 27017:27017 mongo:6.0
# Or check MongoDB is running
mongosh
```

### "Google Maps not loading"
```
Check:
1. API key in .env.local
2. Maps JavaScript API enabled in GCP
3. Browser console for API errors
4. Network tab in DevTools
```

### "Razorpay errors"
```
Check:
1. API keys in environment
2. Amount in paisa (multiply by 100)
3. Currency is "INR"
4. Test/Live mode toggle
```

---

## 📞 Getting Help

- **Documentation**: Read the .md files in root
- **Code Comments**: Hover over functions for JSDoc
- **Issues**: Check GitHub Issues for solutions
- **Slack/Discord**: (Coming soon)

---

## 🎯 Next Steps

1. **Explore the codebase**
   - Start with App.jsx
   - Then explore src/components
   - Finally, check backend/lib

2. **Run locally**
   - Follow setup instructions
   - Make a small change
   - Commit and push

3. **Read documentation**
   - README.md (quick start)
   - SETUP_GUIDE.md (detailed setup)
   - COMPLETE_APPLICATION_DOCUMENTATION.md (features)
   - TECHNICAL_ARCHITECTURE.md (APIs)

4. **Make your first PR**
   - Pick an issue
   - Create feature branch
   - Implement feature
   - Test thoroughly
   - Submit PR with description

---

**Happy Coding! 🚀**

**Document Version**: 1.0.0  
**Last Updated**: 2026-06-12
