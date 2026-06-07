const TRAINING_SET = [
  { distance: 80, hour: 8, dayType: 1, classFactor: 1.0, duration: 120 },
  { distance: 80, hour: 14, dayType: 0, classFactor: 1.0, duration: 100 },
  { distance: 180, hour: 9, dayType: 1, classFactor: 1.15, duration: 240 },
  { distance: 180, hour: 17, dayType: 1, classFactor: 1.15, duration: 255 },
  { distance: 250, hour: 12, dayType: 0, classFactor: 0.95, duration: 260 },
  { distance: 250, hour: 20, dayType: 0, classFactor: 0.95, duration: 230 },
  { distance: 350, hour: 7, dayType: 1, classFactor: 1.2, duration: 360 },
  { distance: 350, hour: 15, dayType: 0, classFactor: 1.0, duration: 310 },
  { distance: 50, hour: 18, dayType: 1, classFactor: 0.9, duration: 75 },
  { distance: 50, hour: 11, dayType: 0, classFactor: 0.85, duration: 65 }
];

const getClassFactor = (busClass) => {
  const normalized = String(busClass || "").toLowerCase();
  if (normalized.includes("gajaraj") || normalized.includes("super") || normalized.includes("deluxe")) return 1.2;
  if (normalized.includes("fast") || normalized.includes("air") || normalized.includes("swift")) return 1.0;
  return 0.9;
};

const buildFeatures = (distanceKm, hour, dayOfWeek, busClass) => {
  const distance = Number(distanceKm) || 0;
  const departureHour = Number(hour) || 12;
  const dayType = [0, 5, 6].includes(Number(dayOfWeek)) ? 1 : 0;
  const classFactor = getClassFactor(busClass);
  return [1, distance, departureHour / 24, dayType, classFactor];
};

const transpose = (matrix) => matrix[0].map((_, colIndex) => matrix.map(row => row[colIndex]));

const multiply = (a, b) => {
  return a.map(row => b[0].map((_, colIndex) => row.reduce((sum, value, rowIndex) => sum + value * b[rowIndex][colIndex], 0)));
};

const invert3x3 = (m) => {
  const a = m[0][0], b = m[0][1], c = m[0][2];
  const d = m[1][0], e = m[1][1], f = m[1][2];
  const g = m[2][0], h = m[2][1], i = m[2][2];
  const det = a*e*i + b*f*g + c*d*h - c*e*g - b*d*i - a*f*h;
  if (!det) return null;
  const invDet = 1 / det;
  return [
    [(e*i - f*h) * invDet, (c*h - b*i) * invDet, (b*f - c*e) * invDet],
    [(f*g - d*i) * invDet, (a*i - c*g) * invDet, (c*d - a*f) * invDet],
    [(d*h - e*g) * invDet, (b*g - a*h) * invDet, (a*e - b*d) * invDet]
  ];
};

const trainLinearRegression = () => {
  const X = TRAINING_SET.map(sample => buildFeatures(sample.distance, sample.hour, sample.dayType, sample.classFactor));
  const y = TRAINING_SET.map(sample => [sample.duration]);
  const Xt = transpose(X);
  const XtX = multiply(Xt, X);
  const XtXinv = invert3x3(XtX);
  if (!XtXinv) return null;
  const XtY = multiply(Xt, y);
  const weights = multiply(XtXinv, XtY).map(row => row[0]);
  return weights;
};

const weights = trainLinearRegression() || [15, 0.9, 2.5, 15, 30];

// Local prediction module (JS matrix regression fallback)
function predictETALocal({ distanceKm, hour, dayOfWeek, busClass }) {
  const features = buildFeatures(distanceKm, hour, dayOfWeek, busClass);
  const predicted = features.reduce((sum, feature, idx) => sum + feature * weights[idx], 0);
  const durationMin = Math.max(15, Math.round(predicted));

  const departureHour = Number(hour) || 12;
  const departureDate = new Date();
  departureDate.setHours(departureHour, 0, 0, 0);
  const arrivalDate = new Date(departureDate.getTime() + durationMin * 60000);

  return {
    predictedDurationMin: durationMin,
    predictedArrival: `${arrivalDate.getHours().toString().padStart(2, "0")}:${arrivalDate.getMinutes().toString().padStart(2, "0")}`,
    confidence: 0.82,
    confidenceRange: { low: Math.round(durationMin * 0.90), high: Math.round(durationMin * 1.10) },
    model: "linear-regression-js-fallback",
    features: {
      distanceKm: Number(distanceKm),
      departureHour,
      peakDay: [0, 5, 6].includes(Number(dayOfWeek)),
      busClass: String(busClass || "standard")
    }
  };
}

// Asynchronous predictETA calling Python service with JS fallback
export async function predictETA({ distanceKm, hour, dayOfWeek, busClass }) {
  const mlServiceUrl = process.env.ML_SERVICE_URL;
  if (mlServiceUrl) {
    try {
      const response = await fetch(`${mlServiceUrl}/predict-eta`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          distanceKm: Number(distanceKm),
          hour: Number(hour) || 12,
          dayOfWeek: Number(dayOfWeek) || 0,
          busClass: String(busClass || "standard")
        })
      });
      if (response.ok) {
        const data = await response.json();
        console.log("Prediction retrieved from Python ML service.");
        return data;
      } else {
        console.warn(`Python ML service returned status ${response.status}. Falling back to JS model.`);
      }
    } catch (error) {
      console.warn("Error calling Python ML service, falling back to JS model:", error.message);
    }
  }

  // Fallback to local JS prediction if service not available or error occurs
  return predictETALocal({ distanceKm, hour, dayOfWeek, busClass });
}
