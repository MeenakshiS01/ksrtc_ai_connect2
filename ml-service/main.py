from fastapi import FastAPI, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
import joblib
import os
import sys

app = FastAPI(title="KSRTC ML Service", version="1.0.0")

# Ensure ml-service directory is in sys.path so we can import train.py
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.joblib")
model = None

class PredictionRequest(BaseModel):
    distanceKm: float = Field(..., ge=1.0)
    hour: int = Field(..., ge=0, le=23)
    dayOfWeek: int = Field(..., ge=0, le=6)
    busClass: str = Field(default="standard")

class PredictionResponse(BaseModel):
    predictedDurationMin: int
    predictedArrival: str
    confidence: float
    model: str
    features: dict

def load_model():
    global model
    if os.path.exists(MODEL_PATH):
        try:
            model = joblib.load(MODEL_PATH)
            print("Model loaded successfully.")
        except Exception as e:
            print(f"Error loading model: {e}")
            model = None
    else:
        print("Model file not found. Running training script...")
        try:
            from train import train_model
            train_model()
            if os.path.exists(MODEL_PATH):
                model = joblib.load(MODEL_PATH)
                print("Model trained and loaded successfully.")
        except Exception as e:
            print(f"Failed to auto-train model: {e}")

@app.on_event("startup")
def startup_event():
    load_model()

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "model_path": MODEL_PATH
    }

@app.post("/predict-eta", response_model=PredictionResponse)
def predict_eta(req: PredictionRequest):
    global model
    if model is None:
        load_model()
        if model is None:
            raise HTTPException(
                status_code=503, 
                detail="ML model is not loaded. Try triggering retraining via POST /train-model."
            )
    
    try:
        import pandas as pd
        from datetime import datetime, timedelta
        
        # Standardize busClass to lower case and match standard/super_fast/gajaraj
        bus_class_map = {
            "gajaraj": "gajaraj", "deluxe": "gajaraj", "super deluxe": "gajaraj", "scania": "gajaraj", "volvo": "gajaraj",
            "super fast": "super_fast", "fast passenger": "super_fast", "superfast": "super_fast", 
            "fast": "super_fast", "swift": "super_fast", "super express": "super_fast",
            "ordinary": "standard", "standard": "standard", "local": "standard", "city": "standard"
        }
        
        req_bus_class = req.busClass.lower()
        matched_class = "standard"
        for k, v in bus_class_map.items():
            if k in req_bus_class:
                matched_class = v
                break
                
        input_df = pd.DataFrame([{
            "distance_km": req.distanceKm,
            "hour": req.hour,
            "day_of_week": req.dayOfWeek,
            "bus_class": matched_class
        }])
        
        predicted = model.predict(input_df)[0]
        duration_min = max(15, int(round(predicted)))
        
        # Calculate mock arrival time
        now = datetime.now()
        departure = now.replace(hour=req.hour, minute=0, second=0, microsecond=0)
        arrival = departure + timedelta(minutes=duration_min)
        
        # Confidence calculation based on features
        confidence = 0.88 if matched_class in ["super_fast", "gajaraj"] else 0.84
        
        return {
            "predictedDurationMin": duration_min,
            "predictedArrival": arrival.strftime("%H:%M"),
            "confidence": confidence,
            "model": "random-forest-v1",
            "features": {
                "distanceKm": req.distanceKm,
                "hour": req.hour,
                "dayOfWeek": req.dayOfWeek,
                "busClass": req.busClass
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction error: {str(e)}")

def retrain_task():
    try:
        from train import train_model
        train_model()
        load_model()
        print("Model retrained and reloaded in background.")
    except Exception as e:
        print(f"Error during background retraining: {e}")

@app.post("/train-model")
def train_model_endpoint(background_tasks: BackgroundTasks):
    background_tasks.add_task(retrain_task)
    return {"status": "retraining started in background"}
