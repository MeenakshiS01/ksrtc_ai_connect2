@echo off
REM Quick start script for KSRTC AI Connect (Windows)

echo.
echo 🚀 KSRTC AI Connect - Quick Start (Windows)
echo =========================================
echo.

REM Check Node.js
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ❌ Node.js not found. Please install Node.js v18+
    exit /b 1
)

for /f "tokens=*" %%i in ('node --version') do set NODE_VERSION=%%i
echo ✅ Node.js %NODE_VERSION%

for /f "tokens=*" %%i in ('npm --version') do set NPM_VERSION=%%i
echo ✅ npm %NPM_VERSION%
echo.

REM Install dependencies
echo 📦 Installing dependencies...
call npm install >nul 2>&1
cd backend
call npm install >nul 2>&1
cd ..
echo ✅ Dependencies installed
echo.

REM Check for .env.local
if not exist .env.local (
    echo ⚠️  .env.local not found. Creating from template...
    (
        echo VITE_GOOGLE_MAPS_API_KEY=AIzaSyDemoKeyForLocalDevelopment
        echo VITE_API_BASE_URL=http://localhost:4000
        echo PORT=4000
        echo MONGODB_URI=mongodb://localhost:27017/ksrtc
        echo OPENAI_API_KEY=sk-demo
        echo GOOGLE_GEMINI_API_KEY=demo
        echo ML_SERVICE_URL=http://localhost:8000
    ) > .env.local
    echo ✅ .env.local created
)

echo.
echo ✅ Setup complete!
echo.
echo 📝 NEXT STEPS:
echo ============
echo.
echo Terminal 1 - Frontend:
echo   npm run dev
echo.
echo Terminal 2 - Backend:
echo   npm run backend:dev
echo.
echo Terminal 3 - MongoDB (Docker):
echo   docker run -d -p 27017:27017 --name ksrtc-mongo mongo:6.0
echo.
echo Then visit: http://localhost:5173
echo.
pause
