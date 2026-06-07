import numpy as np
import pandas as pd
import os

def generate_and_save_data(num_samples=2500):
    np.random.seed(42)
    
    # 1. Generate features
    distances = np.random.uniform(15, 450, num_samples) # 15 to 450 km
    hours = np.random.randint(0, 24, num_samples)
    days_of_week = np.random.randint(0, 7, num_samples)
    bus_classes = np.random.choice(["standard", "super_fast", "gajaraj"], num_samples)
    
    # 2. Simulate duration base speed (km/h)
    # standard: 40 km/h, super_fast: 52 km/h, gajaraj: 62 km/h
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
    
    # Define paths
    current_dir = os.path.dirname(os.path.abspath(__file__))
    data_dir = os.path.join(current_dir, "..", "data")
    os.makedirs(data_dir, exist_ok=True)
    
    csv_path = os.path.join(data_dir, "historical_trips.csv")
    df.to_csv(csv_path, index=False)
    print(f"Dataset containing {num_samples} samples generated and saved to: {csv_path}")

if __name__ == "__main__":
    generate_and_save_data()
