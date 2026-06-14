# KSRTC AI Connect - Technical Architecture & API Reference

## 🏛️ System Architecture

### High-Level Overview

```
┌──────────────────────────────────────────────────────────────┐
│                    CLIENT LAYER (Frontend)                    │
│  React 19.2 SPA + Vite Bundler + Google Maps JavaScript API   │
│  └─ Responsive Design (Mobile-First)                          │
│  └─ Real-time Updates (Polling/WebSockets)                    │
└─────────────────────┬──────────────────────────────────────────┘
                      │ HTTPS/HTTP
┌─────────────────────▼──────────────────────────────────────────┐
│                    API GATEWAY LAYER (Vercel)                  │
│  Edge Functions + Serverless Computing                         │
│  └─ Route: /api/*                                              │
│  └─ Max Duration: 30 seconds per request                       │
│  └─ Rate Limiting: 120 req/min per IP                          │
└─────────────────────┬──────────────────────────────────────────┘
                      │ TCP/IP
┌─────────────────────▼──────────────────────────────────────────┐
│                   BACKEND SERVICES LAYER                       │
│  ┌──────────────┬──────────────┬──────────────┐               │
│  │   Express    │  ML Service  │ Payment Svcs │               │
│  │   (Node.js)  │   (Python)   │  (Razorpay)  │               │
│  └──────┬───────┴──────┬───────┴──────┬───────┘               │
│         │              │              │                       │
│    Port 4000       Port 8000      External API                │
└─────────────────────┬──────────────────────────────────────────┘
                      │ Connection Pooling
┌─────────────────────▼──────────────────────────────────────────┐
│                   DATA & CACHE LAYER                           │
│  ┌──────────────┬──────────────┬──────────────┐               │
│  │  MongoDB     │     Redis    │   File Store │               │
│  │  (Primary)   │   (Cache)    │   (Fallback) │               │
│  └──────────────┴──────────────┴──────────────┘               │
└─────────────────────────────────────────────────────────────────┘
                      │
┌─────────────────────▼──────────────────────────────────────────┐
│                  EXTERNAL SERVICES LAYER                       │
│  ┌────────────┬──────────────┬──────────┬──────────┐          │
│  │ Google Maps│  OpenAI/     │ Razorpay │ Twilio   │          │
│  │ (6 APIs)   │  Gemini      │          │ (SMS/etc)│          │
│  └────────────┴──────────────┴──────────┴──────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🔗 Data Flow Diagrams

### Journey Booking Flow
```
User Input
    ↓
[JourneyPlanner Component]
    ├─ Origin/Destination Autocomplete → Google Places API
    ├─ Route Calculation → Google Directions API
    └─ Fare Calculation → fareCalculator.js
    ↓
[Payment Gateway]
    ├─ Create Order → POST /api/create-order
    ├─ Razorpay Modal
    └─ Verify Payment → POST /api/verify-payment
    ↓
[Booking Creation]
    ├─ Save to MongoDB → bookingsStore.js
    ├─ Generate PDF with QR → ticketService.js
    └─ Send Confirmation
    ↓
[Success]
    └─ Store PNR in localStorage
    └─ Display Ticket with QR Code
```

### Live Tracking Flow
```
Bus GPS (Real-time)
    ↓
[API: /api/track/:pnr]
    ├─ Fetch Booking Details → MongoDB
    ├─ Get Route Waypoints → Google Directions API
    └─ Calculate Position
    ↓
[Frontend: LiveTracker Component]
    ├─ Animate Marker on Map
    ├─ Calculate ETA → /api/predict-eta
    ├─ Show Distance Remaining
    └─ Update Every 5 seconds
    ↓
[User Interface]
    └─ Display Real-time Bus Location
    └─ Show Current Speed & Direction
    └─ Display ETA & Route
```

### AI Chat Flow
```
User Query
    ↓
[KuttanAI Component]
    ├─ Language Detection
    ├─ Send to Backend → POST /api/assistant
    └─ Show Loading State
    ↓
[Backend: aiAssistant.js]
    ├─ Parse Query
    ├─ Route to OpenAI/Gemini
    ├─ Process Response
    └─ Return Answer
    ↓
[Frontend Display]
    └─ Format & Display Response
    └─ Enable Follow-up Questions
```

---

## 📡 API Specification (Detailed)

### 1. Journey Booking API

#### Create Booking
```
POST /api/bookings
Content-Type: application/json

Request Body:
{
  "pnr": "KSR-2024-001",
  "passengerName": "John Doe",
  "phoneNumber": "9876543210",
  "origin": "Kochi",
  "destination": "Thiruvananthapuram",
  "originLat": 9.9312,
  "originLng": 76.2673,
  "destinationLat": 8.5241,
  "destinationLng": 76.9366,
  "travelDate": "2026-06-15T10:00:00Z",
  "fare": 500,
  "busNumber": "KL-15-1234",
  "busName": "AC Express",
  "waypoints": [
    {
      "name": "Ernakulathappan",
      "lat": 9.8891,
      "lng": 76.3096
    }
  ]
}

Response (201 Created):
{
  "_id": "507f1f77bcf86cd799439011",
  "pnr": "KSR-2024-001",
  "status": "confirmed",
  "createdAt": "2026-06-12T06:30:00.000Z",
  "passengerName": "John Doe",
  "travelDate": "2026-06-15T10:00:00.000Z"
}

Error Responses:
400: { "error": "Booking data must include a PNR" }
500: { "error": "Failed to save booking", "details": "..." }
```

#### Get Booking
```
GET /api/bookings/:pnr

Response (200 OK):
{
  "_id": "507f1f77bcf86cd799439011",
  "pnr": "KSR-2024-001",
  "passengerName": "John Doe",
  "origin": "Kochi",
  "destination": "Thiruvananthapuram",
  "travelDate": "2026-06-15T10:00:00Z",
  "fare": 500,
  "status": "confirmed"
}

Error Responses:
404: { "error": "Booking not found" }
500: { "error": "Failed to read booking" }
```

#### List All Bookings
```
GET /api/bookings

Response (200 OK):
[
  { "pnr": "KSR-001", "passengerName": "John Doe", ... },
  { "pnr": "KSR-002", "passengerName": "Jane Smith", ... }
]

Error Responses:
500: { "error": "Failed to read bookings" }
```

---

### 2. Ticket & QR Code API

#### Download Ticket with QR
```
GET /api/download-ticket?pnr=KSR001&passengerName=John+Doe&...

Query Parameters:
- pnr (required): Passenger Reference Number
- passengerName (optional): Full passenger name
- phoneNumber (optional): Contact number
- origin (optional): Boarding point
- destination (optional): Final destination
- travelDate (optional): Travel date (ISO format)
- fare (optional): Ticket price
- busNumber (optional): Bus registration
- busName (optional): Bus type/class

Response (200 OK):
Content-Type: application/pdf
Content-Disposition: attachment; filename=Certificate-KSR001.pdf

[Binary PDF File with Embedded QR Code]

PDF Contents:
- KSRTC Branding Header (Red background)
- Certificate ID (PNR)
- QR Code (100x100px, top-right)
- Issue Date (IST timezone)
- Passenger Details (Two columns)
  - Name, Phone, Origin, Destination
  - Date, Fare, Bus Number/Class
- Status Badge (Green - "JOURNEY SCHEDULED & VERIFIED")
- Footer (Legal disclaimer)

Error Responses:
500: { "error": "Failed to generate PDF ticket", "details": "..." }
```

**Example Usage:**
```bash
curl -o ticket.pdf "http://localhost:4000/api/download-ticket?pnr=KSR001&passengerName=John+Doe&origin=Kochi&destination=TVM&fare=500"
```

---

### 3. Live Tracking API

#### Track Bus
```
GET /api/track/:pnr

Response (200 OK):
{
  "booking": {
    "_id": "507f...",
    "pnr": "KSR001",
    "origin": "Kochi",
    "destination": "Thiruvananthapuram",
    "status": "on route",
    "busNumber": "KL-15-5678",
    "currentLocation": {
      "lat": 9.8891,
      "lng": 76.3096
    },
    "speed": 65,
    "bearing": 180
  },
  "routeWaypoints": [
    {
      "name": "Kochi",
      "lat": 9.9312,
      "lng": 76.2673
    },
    {
      "name": "Ernakulathappan",
      "lat": 9.8891,
      "lng": 76.3096
    },
    {
      "name": "Thiruvananthapuram",
      "lat": 8.5241,
      "lng": 76.9366
    }
  ],
  "status": "on route"
}

Error Responses:
404: { "error": "Booking not found" }
500: { "error": "Failed to load tracking data" }
```

---

### 4. ETA Prediction API

#### Predict Arrival Time
```
GET /api/predict-eta?distanceKm=100&hour=14&dayOfWeek=3&busClass=fast

Query Parameters:
- distanceKm (required): Distance in kilometers
- hour (required): Current hour (0-23)
- dayOfWeek (required): Day of week (0=Sunday, 6=Saturday)
- busClass (required): Bus type (fast, regular, luxury)

Response (200 OK):
{
  "estimatedMinutes": 155,
  "confidence": 0.87,
  "factors": {
    "baseTime": 120,
    "trafficAdjustment": 25,
    "weatherImpact": 10,
    "timeOfDayMultiplier": 1.15
  }
}

Alternative: POST Request
POST /api/predict-eta
Content-Type: application/json

{
  "distanceKm": 100,
  "hour": 14,
  "dayOfWeek": 3,
  "busClass": "fast"
}

Error Responses:
400: { "error": "Missing required parameters" }
500: { "error": "Failed to predict ETA" }
```

---

### 5. Payment API

#### Create Order
```
POST /api/create-order
Content-Type: application/json

Request Body:
{
  "amount": 50000,  // Amount in paisa (500 INR)
  "currency": "INR",
  "receipt": "KSR001",
  "customerId": "CUST001"
}

Response (201 Created):
{
  "razorpayOrderId": "order_1234567890abcde",
  "amount": 50000,
  "currency": "INR",
  "status": "created"
}

Error Responses:
400: { "error": "Invalid amount or currency" }
500: { "error": "Failed to create order" }
```

#### Verify Payment
```
POST /api/verify-payment
Content-Type: application/json

Request Body:
{
  "razorpayOrderId": "order_1234567890abcde",
  "razorpayPaymentId": "pay_1234567890abcde",
  "razorpaySignature": "9ef4dffbfd84f1318f6739a3ce19f9d85851857ae648f114332d8401e0949a3d"
}

Response (200 OK):
{
  "verified": true,
  "status": "completed",
  "amount": 50000,
  "orderId": "order_1234567890abcde"
}

Error Responses:
400: { "error": "Invalid signature" }
401: { "error": "Signature verification failed" }
500: { "error": "Payment verification failed" }
```

---

### 6. AI Assistant API

#### Chat with Kuttan AI
```
POST /api/assistant
Content-Type: application/json

Request Body:
{
  "query": "What are the fares to Thiruvananthapuram?",
  "lang": "EN",
  "thinkMode": false
}

Response (200 OK):
{
  "response": "KSRTC fares to Thiruvananthapuram vary by bus type and time. Regular services cost around ₹300-400, AC Express ₹500-600, and Volvo services ₹700-900. Peak weekend surcharge is +20%.",
  "language": "EN",
  "timestamp": "2026-06-12T06:30:00Z"
}

Language Support:
- "EN": English
- "ML": Malayalam

Error Responses:
400: { "error": "Missing query parameter" }
500: { "error": "Failed to process assistant request" }
```

---

### 7. Health Check API

#### System Status
```
GET /api/health

Response (200 OK):
{
  "status": "healthy",
  "timestamp": "2026-06-12T06:35:20.000Z",
  "services": {
    "database": "connected",
    "mlService": "healthy"
  }
}

Status Values:
- "healthy": All systems operational
- "degraded": Some services unavailable
- "unhealthy": Critical services down

Services Status:
- "connected": MongoDB OK
- "disconnected": MongoDB error
- "healthy": ML service OK
- "unhealthy": ML service error
- "unreachable": ML service not configured
- "not_configured": Service not set up
```

#### Server Ping
```
GET /api/ping

Response (200 OK):
{
  "status": "ok",
  "service": "KSRTC AI backend"
}
```

---

## 🔄 Middleware & Utilities

### Rate Limiting Middleware
```javascript
// Applied to all endpoints
// Max: 120 requests/minute per IP
// Rate limit header: X-RateLimit-Remaining

Response (429 Too Many Requests):
{
  "error": "Too many requests. Please try again later."
}
```

### Error Handling
```javascript
// Consistent error format across APIs
{
  "error": "Human-readable error message",
  "details": "Technical details (dev mode only)"
}

HTTP Status Codes:
- 200: Success
- 201: Created
- 400: Bad Request
- 404: Not Found
- 429: Too Many Requests
- 500: Server Error
- 503: Service Unavailable
```

### CORS Headers
```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization
```

---

## 🗄️ Database Models

### Booking Model
```javascript
{
  _id: ObjectId,
  pnr: String,                    // Unique identifier
  passengerName: String,
  phoneNumber: String,
  origin: String,
  destination: String,
  originLat: Number,
  originLng: Number,
  destinationLat: Number,
  destinationLng: Number,
  travelDate: Date,
  fare: Number,
  busNumber: String,
  busName: String,
  status: String,                 // confirmed, cancelled, completed
  paymentStatus: String,          // pending, completed, failed
  createdAt: Date,
  updatedAt: Date,
  waypoints: [{
    name: String,
    lat: Number,
    lng: Number
  }]
}
```

### Payment Model
```javascript
{
  _id: ObjectId,
  razorpayOrderId: String,
  razorpayPaymentId: String,
  amount: Number,                 // In paisa
  currency: String,
  status: String,                 // created, completed, failed
  bookingId: ObjectId,
  createdAt: Date,
  verifiedAt: Date
}
```

### Feedback Model
```javascript
{
  _id: ObjectId,
  bookingId: ObjectId,
  rating: Number,                 // 1-5 stars
  comments: String,
  driverRating: Number,
  conductorRating: Number,
  cleanliness: Number,
  comfort: Number,
  createdAt: Date
}
```

---

## 🔒 Security Considerations

### Input Validation
- All query parameters validated
- Phone numbers: 10 digits
- Fare amounts: positive numbers
- Coordinates: valid latitude/longitude
- Dates: ISO 8601 format

### Rate Limiting
- Per-IP rate limiting: 120 req/minute
- Prevents abuse and DDoS attacks
- Automatic reset every 60 seconds

### Secret Management
- API keys in environment variables
- No secrets in version control
- .env.local for local development
- Vercel secrets for production

### Error Responses
- No stack traces in production
- Generic error messages to users
- Detailed logs on server side
- HTTPS enforced in production

---

## 📈 Performance Optimization

### Frontend
- Code splitting with Vite
- Lazy loading of components
- Image optimization
- Caching strategy
- Minimal re-renders (React optimization)

### Backend
- Connection pooling (MongoDB)
- Response caching headers
- Timeout protection
- Efficient queries with indexing
- Async/await for non-blocking operations

### Database
- Indexes on frequently queried fields
- TTL index for old records
- Connection limits
- Query optimization

---

## 🧪 Testing Strategy

### API Testing
```bash
# Test health check
curl http://localhost:4000/api/health

# Test booking creation
curl -X POST http://localhost:4000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{"pnr":"TEST001","passengerName":"John","origin":"Kochi","destination":"TVM"}'

# Test ETA prediction
curl "http://localhost:4000/api/predict-eta?distanceKm=100&hour=14&dayOfWeek=3&busClass=fast"

# Test PDF generation
curl -o ticket.pdf "http://localhost:4000/api/download-ticket?pnr=TEST001"
```

---

**Document Version**: 1.0.0  
**Last Updated**: 2026-06-12  
**Status**: ✅ Complete
