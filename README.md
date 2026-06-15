# KSRTC-AI Connect — Transit Super-App

**KSRTC-AI Connect** is a production-ready, mobile-first React single-page application built for passengers of the Kerala State Road Transport Corporation (KSRTC). It integrates live Google Maps experiences, smart food delivery locking systems, digital concessions, emergency SOS alarms, and a secret Admin Control Desk.

✅ **Status:** Fully working and production-ready for Vercel deployment

---

## 🚀 Quick Start (30 seconds)

### Windows Users:
```bash
quick-start.bat
```

### macOS/Linux Users:
```bash
bash quick-start.sh
```

Or manually:
```bash
npm run setup
npm run dev                  # Terminal 1: Frontend (port 5173)
npm run backend:dev         # Terminal 2: Backend (port 4000)
docker run -d -p 27017:27017 mongo:6.0  # Terminal 3: MongoDB
```

Then visit: **http://localhost:5173**

---

## 🛠️ Google Cloud Platform Setup

This application utilizes official Google Maps services. To operate the maps modules successfully, make sure to enable the following APIs in your Google Cloud Console project:

1. **Maps JavaScript API**: Renders the dynamic Noir map canvas.
2. **Directions API**: Decodes route polylines and routes buses along actual road networks.
3. **Places API (New)**: Powers Autocomplete depot searches, restricted to India and biased to Kerala.
4. **Geocoding API**: Resolves coordinates into address segments.
5. **Distance Matrix API**: Computes real-time ETAs and distances between stops.
6. **Roads API**: Snaps moving GPS bus coordinates to the highway grid.

### 🗝️ Environment Variables Configuration

Create a `.env.local` file in the root project folder:

```env
VITE_GOOGLE_MAPS_API_KEY=YOUR_SECURE_GOOGLE_MAPS_API_KEY
VITE_API_BASE_URL=http://localhost:4000

# Backend (optional for local dev)
PORT=4000
MONGODB_URI=mongodb://localhost:27017/ksrtc
OPENAI_API_KEY=your-key-here
GOOGLE_GEMINI_API_KEY=your-key-here
```

*Note: The app will run smoothly offline or without an API key by gracefully switching to a high-fidelity interactive SVG projection map of Kerala.*

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
cd backend && npm install && cd ..
```

### 2. Launch Local Dev Server
```bash
npm run dev
```

### 2.1 Run the Backend Locally
Open a second terminal and run:
```bash
npm run backend:dev
```

The frontend uses the same API paths locally and in production:
- `/api/assistant` — AI chat
- `/api/predict-eta` — ETA predictions
- `/api/bookings` — Booking management
- `/api/track` — Live tracking
- `/api/health` — System health check

### 3. Build for Production
```bash
npm run build
```

### 4. Deploy to Vercel
1. Push to GitHub
2. Connect repository to Vercel
3. Set environment variables in Vercel dashboard
4. Vercel auto-deploys!

**Or manually:**
```bash
npm install -g vercel
vercel login
vercel deploy --prod
```

---

## 📱 Core Features

- **Journey Planner Map**: Dynamic autocompletes, routes, and flexible fare calculations (+20% peak weekends / -15% off-peak).
- **Live Tracker Map**: Animated vehicle markers moving smoothly based on speed and bearing math.
- **Food Stop Map**: Integrated 5km radius ordering lockout zones.
- **Student Concession portal**: QR passes, wallet, and Recharts analytics.
- **Emergency SOS Distress Control**: Converts coordinates to DMS format and engages haptic vibrations.
- **Admin Dashboard**: PIN-gated panel (`ksrtc2025`) for manifest CSV exports and active fleet status maps.
