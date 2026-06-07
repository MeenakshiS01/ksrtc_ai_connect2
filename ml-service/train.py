import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestRegressor
import joblib
import os

def generate_synthetic_data(num_samples=2000):
    np.random.seed(42)
    
    # 1. Generate features
    distances = np.random.uniform(15, 450, num_samples) # 15 to 450 km
    hours = np.random.randint(0, 24, num_samples)
    days_of_week = np.random.randint(0, 7, num_samples)
    bus_classes = np.random.choice(["standard", "super_fast", "gajaraj"], num_samples)
    
    # 2. Simulate duration base speed (km/h)
    # standard: 40 km/h, super_fast: 50 km/h, gajaraj: 60 km/h
    base_speeds = np.zeros(num_samples)
    base_speeds[bus_classes == "standard"] = 40.0
    base_speeds[bus_classes == "super_fast"] = 52.0
    base_speeds[bus_classes == "gajaraj"] = 62.0
    
    # Peak hour traffic slowdown factor (8-10 AM, 5-8 PM)
    traffic_slowdown = np.ones(num_samples)
    peak_hours = ((hours >= 8) & (hours <= 10)) | ((hours >= 17) & (hours <= 20))
    traffic_slowdown[peak_hours] = 0.72 # 28% slowdown during peak traffic
    
    # Weekend slowdown factor (tourism/congestion on Saturday/Sunday)
    weekend = (days_of_week == 5) | (days_of_week == 6)
    traffic_slowdown[weekend] *= 0.90 # additional 10% slowdown
    
    # Final speed with random noise (+/- 8%)
    noise = np.random.uniform(0.92, 1.08, num_samples)
    speeds = base_speeds * traffic_slowdown * noise
    
    # Duration in minutes = (distance / speed) * 60 + terminal buffer time
    durations = (distances / speeds) * 60 + np.random.uniform(10, 25, num_samples)
    durations = np.round(durations).astype(int)
    
    df = pd.DataFrame({
        "distance_km": distances,
        "hour": hours,
        "day_of_week": days_of_week,
        "bus_class": bus_classes,
        "duration_min": durations
    })
    
    return df

def train_model():
    current_dir = os.path.dirname(os.path.abspath(__file__))
    csv_path = os.path.join(current_dir, "..", "data", "historical_trips.csv")
    
    if os.path.exists(csv_path):
        print(f"Loading training data from {csv_path}...")
        df = pd.read_csv(csv_path)
    else:
        print("Training data CSV not found. Running dataset generator...")
        try:
            from generate_dataset import generate_and_save_data
            generate_and_save_data(2000)
            df = pd.read_csv(csv_path)
        except Exception as e:
            print(f"Failed to generate dataset, falling back to in-memory generation: {e}")
            df = generate_synthetic_data(2000)
    
    X = df[["distance_km", "hour", "day_of_week", "bus_class"]]
    y = df["duration_min"]
    
    # Define Column Transformer for pre-processing
    preprocessor = ColumnTransformer(
        transformers=[
            ("num", StandardScaler(), ["distance_km", "hour", "day_of_week"]),
            ("cat", OneHotEncoder(handle_unknown="ignore"), ["bus_class"])
        ]
    )
    
    # Combine in pipeline with a Random Forest Regressor
    pipeline = Pipeline(steps=[
        ("preprocessor", preprocessor),
        ("regressor", RandomForestRegressor(n_estimators=80, max_depth=10, random_state=42))
    ])
    
    # Split data
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    print("Training Random Forest model...")
    pipeline.fit(X_train, y_train)
    
    # Calculate metrics
    train_score = pipeline.score(X_train, y_train)
    test_score = pipeline.score(X_test, y_test)
    predictions = pipeline.predict(X_test)
    mae = np.mean(np.abs(predictions - y_test))
    
    print(f"Model trained successfully!")
    print(f"Train R^2: {train_score:.4f}")
    print(f"Test R^2: {test_score:.4f}")
    print(f"Test MAE (minutes): {mae:.2f}")
    
    # Save the model
    model_path = os.path.join(os.path.dirname(__file__), "model.joblib")
    joblib.dump(pipeline, model_path)
    print(f"Saved model to {model_path}")
    
if __name__ == "__main__":
    train_model()
