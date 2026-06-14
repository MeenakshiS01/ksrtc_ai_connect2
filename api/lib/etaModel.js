// Simple ETA prediction model based on traffic patterns
export async function predictETA({ distanceKm, hour, dayOfWeek, busClass }) {
  // Validate inputs
  const distance = parseFloat(distanceKm);
  const departureHour = parseInt(hour) || new Date().getHours();
  const dow = parseInt(dayOfWeek) || new Date().getDay();
  const busType = busClass || "ordinary";

  if (isNaN(distance) || distance <= 0) {
    throw new Error("Valid distanceKm is required");
  }

  // Base speeds (km/h) by bus class
  const baseSpeeds = {
    ordinary: 35,
    fast: 45,
    superfast: 55,
    gajaraj: 50,
    minnal: 60,
    swift: 55
  };

  const baseSpeed = baseSpeeds[busType.toLowerCase()] || 40;

  // Traffic multiplier based on time of day
  const getTrafficMultiplier = (h) => {
    if ((h >= 7 && h <= 9) || (h >= 17 && h <= 19)) return 0.75; // Peak hours
    if ((h >= 10 && h <= 16)) return 1.1; // Off-peak
    if ((h >= 20 && h <= 23) || (h >= 0 && h <= 6)) return 1.2; // Night (less traffic)
    return 1.0;
  };

  // Weekend adjustment
  const isWeekend = dow === 0 || dow === 6;
  const weekendMultiplier = isWeekend ? 0.9 : 1.0;

  // Calculate effective speed
  const effectiveSpeed = baseSpeed * getTrafficMultiplier(departureHour) * weekendMultiplier;
  const travelTimeMinutes = Math.round((distance / effectiveSpeed) * 60);
  const travelTimeHours = (travelTimeMinutes / 60).toFixed(2);

  // Calculate arrival time
  const departureTime = new Date();
  departureTime.setHours(departureHour, 0, 0);
  const arrivalTime = new Date(departureTime.getTime() + travelTimeMinutes * 60000);

  return {
    distanceKm: distance,
    busClass: busType,
    departureHour,
    dayOfWeek: dow,
    estimatedMinutes: travelTimeMinutes,
    estimatedHours: parseFloat(travelTimeHours),
    estimatedSpeed: Math.round(effectiveSpeed),
    arrivalTime: arrivalTime.toISOString(),
    confidence: 0.75,
    model: "v1.0"
  };
}
