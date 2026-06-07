/**
 * KSRTC Fare Calculator 
 * Integrates with Google Maps Distance Matrix API to calculate distances 
 * and applies the business logic for standard rates, minimums, and flexi-fares.
 */

import { FLEET_TYPES } from '../../src/data/fleet.js';

function calculateFare(distanceKm, busClass = 'ordinary', travelDate = new Date()) {
    // Normalize bus class string
    const normalizedClass = String(busClass).toLowerCase().replace(' ', '_');
    const fleet = FLEET_TYPES.find(f => f.id === normalizedClass) || FLEET_TYPES.find(f => f.id === 'ordinary');

    let baseFare = fleet.isFlat ? fleet.flatFare : distanceKm * fleet.ratePerKm;

    // Apply minimum fare constraint (defaults to 10 if not specified for a non-flat fleet)
    if (!fleet.isFlat && baseFare < (fleet.minFare || 10)) {
        baseFare = fleet.minFare || 10;
    }

    // Dynamic Flexi Fares (based on KSRTC policy)
    // 0 = Sunday, 6 = Saturday
    const dayOfWeek = new Date(travelDate).getDay();
    const isPeak = dayOfWeek === 0 || dayOfWeek === 6;
    const isOffPeak = dayOfWeek === 2 || dayOfWeek === 3; // Tue/Wed are off-peak

    let finalFare = baseFare;
    if (isPeak) {
        finalFare *= 1.20; // +20% peak weekends
    } else if (isOffPeak) {
        finalFare *= 0.85; // -15% off-peak
    }

    // Return rounded to the nearest Rupee
    return Math.round(finalFare);
}

export async function getEstimatedFare(origin, destination, busClass = 'ordinary', travelDate = new Date()) {
    // Defaults to the environment variable set in your Vercel/Local config
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) throw new Error("Google Maps API Key is missing");

    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(origin)}&destinations=${encodeURIComponent(destination)}&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== 'OK' || !data.rows[0]?.elements[0]?.distance) {
        throw new Error("Could not calculate distance between the specified locations.");
    }

    // The API returns distance in meters, so we convert it to kilometers
    const distanceKm = data.rows[0].elements[0].distance.value / 1000;
    const estimatedFare = calculateFare(distanceKm, busClass, travelDate);

    return {
        distanceKm,
        estimatedFare,
        busClass,
        currency: 'INR'
    };
}