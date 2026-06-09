# KSRTC-AI Connect — Transit Super-App

**KSRTC-AI Connect** is a production-ready, mobile-first React single-page application built for passengers of the Kerala State Road Transport Corporation (KSRTC). It integrates live Google Maps experiences, smart food delivery locking systems, digital concessions, emergency SOS alarms, and a secret Admin Control Desk.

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

Create a `.env` file in the root project folder:

```env
VITE_GOOGLE_MAPS_API_KEY=YOUR_SECURE_GOOGLE_MAPS_API_KEY
```

Create a `backend/.env` file for the AI/ML backend:

```env
OPENAI_API_KEY=YOUR_OPENAI_API_KEY
GOOGLE_GEMINI_API_KEY=YOUR_GOOGLE_GEMINI_API_KEY
```

*Note: The app will run smoothly offline or without an API key by gracefully switching to a high-fidelity interactive SVG projection map of Kerala.*

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm install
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
- `/api/assistant`
- `/api/predict-eta`

### 3. Build for Production
```bash
npm run build
```

### 4. Deploy to Vercel
1. Install the Vercel CLI if needed: `npm install -g vercel`
2. Run `vercel login` and `vercel` from the project root.
3. Ensure the following environment variables are configured in Vercel:
   - `VITE_GOOGLE_MAPS_API_KEY` (required for accurate depot maps and distances)
   - `OPENAI_API_KEY` or `GOOGLE_GEMINI_API_KEY`
4. Vercel will build the frontend with `vite build` and deploy API routes from `api/*.js`.

---

## 📱 Core Features

- **Journey Planner Map**: Dynamic autocompletes, routes, and flexible fare calculations (+20% peak weekends / -15% off-peak).
- **Live Tracker Map**: Animated vehicle markers moving smoothly based on speed and bearing math.
- **Food Stop Map**: Integrated 5km radius ordering lockout zones.
- **Student Concession portal**: QR passes, wallet, and Recharts analytics.
- **Emergency SOS Distress Control**: Converts coordinates to DMS format and engages haptic vibrations.
- **Admin Dashboard**: PIN-gated panel (`ksrtc2025`) for manifest CSV exports and active fleet status maps.
