# KSRTC AI Connect - Complete Setup & Deployment Guide

## 🚀 Quick Start (Local Development)

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)
- Git

### Step 1: Install Dependencies
```bash
npm install
cd backend && npm install && cd ..
```

### Step 2: Configure Environment
Create `.env.local` in root (copy from `.env.local` template):
```env
VITE_GOOGLE_MAPS_API_KEY=your-key
VITE_API_BASE_URL=http://localhost:4000
PORT=4000
MONGODB_URI=mongodb://localhost:27017/ksrtc
OPENAI_API_KEY=your-key (optional)
GOOGLE_GEMINI_API_KEY=your-key (optional)
```

### Step 3: Start Services

**Terminal 1 - Frontend:**
```bash
npm run dev
# Opens at http://localhost:5173
```

**Terminal 2 - Backend:**
```bash
npm run backend:dev
# Runs at http://localhost:4000
```

### Step 4: Test API
```bash
curl http://localhost:4000/api/health
# Should return: { "status": "healthy", ... }
```

---

## 🐳 Docker Compose Setup

### Start All Services:
```bash
docker-compose up -d
```

Services available:
- Backend: `http://localhost:4000`
- Frontend: `http://localhost:5173` 
- MongoDB: `mongodb://localhost:27017`
- Redis: `localhost:6379`
- ML Service: `http://localhost:8000` (if configured)

### Stop All Services:
```bash
docker-compose down -v
```

---

## 🚀 Deploy to Vercel

### Step 1: Create Vercel Account
- Sign up at https://vercel.com
- Connect your GitHub repository

### Step 2: Set Environment Variables in Vercel
In Vercel Dashboard → Settings → Environment Variables, add:

```
VITE_GOOGLE_MAPS_API_KEY=your-key
VITE_API_BASE_URL=https://your-app.vercel.app
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/ksrtc
OPENAI_API_KEY=your-key (optional)
GOOGLE_GEMINI_API_KEY=your-key (optional)
RAZORPAY_KEY_ID=your-key (optional)
RAZORPAY_KEY_SECRET=your-key (optional)
ML_SERVICE_URL=https://ml-service.your-domain.com (optional)
NODE_ENV=production
```

### Step 3: Deploy
```bash
npm run build
vercel deploy --prod
```

OR just push to GitHub and Vercel auto-deploys.

### Step 4: Verify Deployment
```bash
curl https://your-app.vercel.app/api/health
```

---

## ✅ API Endpoints

### Core Endpoints:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/health` | System health check |
| GET/POST | `/api/bookings` | List/create bookings |
| GET | `/api/bookings?pnr=XYZ` | Get specific booking |
| GET | `/api/track?pnr=XYZ` | Track bus with booking |
| POST | `/api/predict-eta` | Get ETA prediction |
| POST | `/api/assistant` | AI assistant chat |
| POST | `/api/create-order` | Create Razorpay order |
| POST | `/api/verify-payment` | Verify payment signature |
| GET | `/api/download-ticket?pnr=XYZ` | Download PDF ticket |
| POST | `/api/train-model` | Trigger ML retraining |

### Example Requests:

**Health Check:**
```bash
curl http://localhost:4000/api/health
```

**Create Booking:**
```bash
curl -X POST http://localhost:4000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "pnr": "KSRTC001",
    "passengerName": "John Doe",
    "phoneNumber": "9999999999",
    "origin": "Kochi",
    "originLat": 9.9312,
    "originLng": 76.2673,
    "destination": "Thiruvananthapuram",
    "destinationLat": 8.5241,
    "destinationLng": 76.9366,
    "fare": 150
  }'
```

**AI Assistant:**
```bash
curl -X POST http://localhost:4000/api/assistant \
  -H "Content-Type: application/json" \
  -d '{"query": "What are the KSRTC fares?", "lang": "EN"}'
```

**ETA Prediction:**
```bash
curl -X POST http://localhost:4000/api/predict-eta \
  -H "Content-Type: application/json" \
  -d '{"distanceKm": 100, "hour": 14, "dayOfWeek": 3, "busClass": "fast"}'
```

---

## 🔧 Troubleshooting

### MongoDB Connection Issues
```bash
# Test MongoDB connection
mongosh mongodb://localhost:27017/ksrtc

# If using MongoDB Atlas, ensure:
# 1. IP whitelist includes your IP
# 2. Username/password are URL-encoded
```

### API Routes Not Working
```bash
# Check if backend is running
curl http://localhost:4000/api/health

# Check logs
npm run backend:dev
```

### Frontend API Base URL
- Update `VITE_API_BASE_URL` in `.env.local`
- Restart frontend dev server: `npm run dev`

### Missing Dependencies
```bash
rm -rf node_modules package-lock.json
npm install
cd backend && npm install && cd ..
```

---

## 📊 Performance Optimization

### Frontend:
- ✅ Lazy-loaded components
- ✅ Code splitting with Vite
- ✅ Service Worker for offline support
- ✅ Cached API responses

### Backend (Vercel):
- ✅ Connection pooling for MongoDB
- ✅ Request rate limiting (120 req/min)
- ✅ Graceful fallback to JSON file storage
- ✅ Timeout protection (10-30s per endpoint)

### Monitoring:
- Check `/api/health` regularly
- Monitor Vercel dashboard for function duration
- Check MongoDB Atlas metrics

---

## 🔐 Security Checklist

- [ ] Change `ADMIN_PIN` from default
- [ ] Use strong MongoDB password
- [ ] Enable IP whitelist in MongoDB Atlas
- [ ] Use HTTPS for all connections
- [ ] Rotate API keys regularly
- [ ] Don't commit `.env` files
- [ ] Enable rate limiting (already done)
- [ ] Use secure CORS headers (already done)

---

## 📞 Support

For issues, check:
1. Logs in Vercel Dashboard
2. MongoDB Atlas metrics
3. Frontend console errors (F12)
4. Network tab for API calls

