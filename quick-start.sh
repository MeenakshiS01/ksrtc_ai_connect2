#!/bin/bash
# Quick start script for KSRTC AI Connect

set -e

echo "🚀 KSRTC AI Connect - Quick Start"
echo "=================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Please install Node.js v18+"
    exit 1
fi

echo "✅ Node.js $(node --version)"
echo "✅ npm $(npm --version)"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install > /dev/null 2>&1
cd backend && npm install > /dev/null 2>&1 && cd ..
echo "✅ Dependencies installed"
echo ""

# Check for .env.local
if [ ! -f .env.local ]; then
    echo "⚠️  .env.local not found. Creating from template..."
    cp .env.local .env.local.bak 2>/dev/null || true
    echo "VITE_GOOGLE_MAPS_API_KEY=AIzaSyDemoKeyForLocalDevelopment" > .env.local
    echo "VITE_API_BASE_URL=http://localhost:4000" >> .env.local
    echo "PORT=4000" >> .env.local
    echo "MONGODB_URI=mongodb://localhost:27017/ksrtc" >> .env.local
    echo "OPENAI_API_KEY=sk-demo" >> .env.local
    echo "GOOGLE_GEMINI_API_KEY=demo" >> .env.local
    echo "ML_SERVICE_URL=http://localhost:8000" >> .env.local
    echo "✅ .env.local created"
fi

echo ""
echo "✅ Setup complete!"
echo ""
echo "📝 NEXT STEPS:"
echo "============"
echo ""
echo "Terminal 1 - Frontend:"
echo "  npm run dev"
echo ""
echo "Terminal 2 - Backend:"
echo "  npm run backend:dev"
echo ""
echo "Terminal 3 - MongoDB (Docker):"
echo "  docker run -d -p 27017:27017 --name ksrtc-mongo mongo:6.0"
echo ""
echo "Then visit: http://localhost:5173"
echo ""
