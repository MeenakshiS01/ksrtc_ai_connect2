#!/bin/bash

# KSRTC AI Connect Developer & Production Setup Helper Script
set -e

echo "=========================================================="
echo "⚡ Starting KSRTC AI Connect Setup..."
echo "=========================================================="

# 1. Verify Development Environment Dependencies
echo "🔍 Checking basic system requirements..."

if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed. Please install Node.js 18+."
    exit 1
fi
NODE_VERSION=$(node -v | cut -d'v' -f2)
echo "✅ Node.js version $NODE_VERSION is installed."

if ! command -v python3 &> /dev/null && ! command -v python &> /dev/null; then
    echo "❌ Error: Python is not installed. Please install Python 3.11+."
    exit 1
fi

PYTHON_CMD="python3"
if ! command -v python3 &> /dev/null; then
    PYTHON_CMD="python"
fi
PYTHON_VERSION=$($PYTHON_CMD -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
echo "✅ Python version $PYTHON_VERSION is installed (using command: $PYTHON_CMD)."

if ! command -v git &> /dev/null; then
    echo "⚠️ Warning: Git is not installed. Source control verification skipped."
else
    echo "✅ Git is installed."
fi

# 2. Setup Configuration files (.env)
echo "📝 Setting up environment variables..."
if [ ! -f .env ]; then
    echo "📁 Creating root .env file from template..."
    cp .env.example .env
    echo "⚠️ Action Required: Fill in your credentials in the root .env file."
else
    echo "✅ Root .env file already exists."
fi

if [ ! -f backend/.env ]; then
    echo "📁 Creating backend/.env file from template..."
    cp backend/.env.example backend/.env
    echo "⚠️ Action Required: Fill in your credentials in backend/.env."
else
    echo "✅ backend/.env file already exists."
fi

# 3. Install Node dependencies
echo "📦 Installing root/frontend Node packages..."
npm install

echo "📦 Installing backend Node packages..."
cd backend
npm install
cd ..

# 4. Install Python ML service dependencies
echo "🐍 Setting up Python Virtual Environment..."
if [ ! -d ml-service/.venv ]; then
    $PYTHON_CMD -m venv ml-service/.venv
    echo "✅ Created virtual environment in ml-service/.venv"
fi

echo "📦 Installing Python packages inside virtual environment..."
source ml-service/.venv/bin/activate || source ml-service/.venv/Scripts/activate

pip install --upgrade pip
pip install -r ml-service/requirements.txt

# 5. Generate Training Dataset and Pre-train ML model
echo "📊 Generating synthetic historical trip dataset..."
python ml-service/generate_dataset.py

echo "🤖 Pre-training random forest ETA model..."
python ml-service/train.py

deactivate
echo "=========================================================="
echo "🎉 Setup Completed Successfully!"
echo "=========================================================="
echo "To run the application locally:"
echo "1) Start backend API: npm run backend:dev"
echo "2) Start frontend: npm run dev"
echo "3) Start ML Service: cd ml-service && source .venv/bin/activate && uvicorn main:app --reload"
echo "=========================================================="
