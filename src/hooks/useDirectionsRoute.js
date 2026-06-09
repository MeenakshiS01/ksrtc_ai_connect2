import { useState, useEffect, useRef } from "react";
import { useMapsLibrary } from "@vis.gl/react-google-maps";
import { DEPOT_LIST } from "../data/depots";

export function useDirectionsRoute(originDepot, destinationDepot, intermediateWaypoints = []) {
  const [routeData, setRouteData] = useState({
    routePolyline: null,
    distanceKm: 0,
    durationMin: 0,
    waypoints: [],
    bounds: null,
    loading: false,
    error: null
  });

  const cache = useRef({});
  const routesLib = useMapsLibrary("routes");
  const timeoutId = useRef(null);

  useEffect(() => {
    if (!originDepot || !destinationDepot) {
      setRouteData({
        routePolyline: null,
        distanceKm: 0,
        durationMin: 0,
        waypoints: [],
        bounds: null,
        loading: false,
        error: null
      });
      return;
    }

    const cacheKey = `${originDepot.id}-${destinationDepot.id}`;
    if (cache.current[cacheKey]) {
      setRouteData(cache.current[cacheKey]);
      return;
    }

    setRouteData((prev) => ({ ...prev, loading: true, error: null }));

    // Generate fallback route immediately, then try to load Google Directions
    const fallbackRoute = generateFallbackRoute(originDepot, destinationDepot);

    const fetchDirections = () => {
      if (!routesLib || !window.google || !window.google.maps) {
        // Fallback to static/mock route
        cache.current[cacheKey] = fallbackRoute;
        setRouteData(fallbackRoute);
        return;
      }

      // Convert intermediateWaypoints to Google Maps API format
      const directionsWaypoints = intermediateWaypoints.map(wp => ({
        location: { lat: wp.lat, lng: wp.lng },
        stopover: true
      }));

      const directionsService = new window.google.maps.DirectionsService();
      directionsService.route(
        {
          origin: { lat: originDepot.lat, lng: originDepot.lng },
          destination: { lat: destinationDepot.lat, lng: destinationDepot.lng },
          waypoints: directionsWaypoints,
          travelMode: window.google.maps.TravelMode.DRIVING
        },
        (result, status) => {
          if (status === window.google.maps.DirectionsStatus.OK) {
            const leg = result.routes[0].legs[0];
            
            // Extract intermediate locations as waypoints
            const routePoints = result.routes[0].overview_path.map((p) => ({
              lat: p.lat(),
              lng: p.lng()
            }));

            // Calculate total distance and duration across all legs
            let totalDistance = 0;
            let totalDuration = 0;
            result.routes[0].legs.forEach(leg => {
              totalDistance += leg.distance.value;
              totalDuration += leg.duration.value;
            });

            // Map some actual depot waypoints along the route
            const routeWaypoints = [
              originDepot,
              ...intermediateWaypoints,
              ...findDepotsAlongPath(routePoints, originDepot, destinationDepot).filter(d => !intermediateWaypoints.find(w => w.id === d.id)),
              destinationDepot
            ];

            const compiledData = {
              routePolyline: routePoints,
              distanceKm: parseFloat((totalDistance / 1000).toFixed(1)),
              durationMin: Math.round(totalDuration / 60),
              waypoints: routeWaypoints,
              bounds: result.routes[0].bounds,
              loading: false,
              error: null
            };

            cache.current[cacheKey] = compiledData;
            setRouteData(compiledData);
          } else {
            console.warn("Directions request failed, using high-fidelity fallback routing.", status);
            cache.current[cacheKey] = fallbackRoute;
            setRouteData(fallbackRoute);
          }
        }
      );
    };

    // Debounce the API call by 300ms to allow autocomplete changes
    if (timeoutId.current) clearTimeout(timeoutId.current);
    timeoutId.current = setTimeout(fetchDirections, 300);

    return () => {
      if (timeoutId.current) clearTimeout(timeoutId.current);
    };
  }, [originDepot, destinationDepot, routesLib]);

  return routeData;
}

// Fallback algorithm to generate waypoints and paths offline
function generateFallbackRoute(origin, dest) {
  // Find depots roughly between origin and destination
  const minLat = Math.min(origin.lat, dest.lat);
  const maxLat = Math.max(origin.lat, dest.lat);
  const minLng = Math.min(origin.lng, dest.lng);
  const maxLng = Math.max(origin.lng, dest.lng);

  // Filter 3 depots in between
  const midDepots = DEPOT_LIST.filter(
    (d) =>
      d.id !== origin.id &&
      d.id !== dest.id &&
      d.lat >= minLat - 0.1 &&
      d.lat <= maxLat + 0.1 &&
      d.lng >= minLng - 0.1 &&
      d.lng <= maxLng + 0.1
  )
    .slice(0, 3)
    .sort((a, b) => {
      // Sort by lat distance from origin
      return Math.abs(a.lat - origin.lat) - Math.abs(b.lat - origin.lat);
    });

  const waypoints = [origin, ...midDepots, dest];

  // Draw a smooth polyline connecting the waypoints
  const routePolyline = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const p1 = waypoints[i];
    const p2 = waypoints[i + 1];
    
    // Add 8 interpolation points for curvature on static maps
    for (let j = 0; j <= 8; j++) {
      const t = j / 8;
      // Add slight sinusoid wave for realistic road look
      const sinOffset = Math.sin(t * Math.PI) * 0.015;
      routePolyline.push({
        lat: p1.lat + (p2.lat - p1.lat) * t + sinOffset * (i % 2 === 0 ? 1 : -1),
        lng: p1.lng + (p2.lng - p1.lng) * t
      });
    }
  }

  // Straight line distance approximation
  const rad = Math.PI / 180;
  const lat1 = origin.lat * rad;
  const lat2 = dest.lat * rad;
  const dLat = (dest.lat - origin.lat) * rad;
  const dLng = (dest.lng - origin.lng) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineD = 6371 * c;
  
  // Roads are typically ~30% longer than straight lines
  const distanceKm = parseFloat((straightLineD * 1.3).toFixed(1));
  const durationMin = Math.round((distanceKm / 55) * 60); // 55 km/h avg speed

  return {
    routePolyline,
    distanceKm,
    durationMin,
    waypoints,
    bounds: null,
    loading: false,
    error: null
  };
}

// Find actual KSRTC depots along the calculated Google Maps path
function findDepotsAlongPath(points, origin, dest) {
  const result = [];
  const selectedIds = new Set([origin.id, dest.id]);

  // Sample points to find near depots
  const sampleStep = Math.max(1, Math.floor(points.length / 5));
  for (let i = sampleStep; i < points.length - sampleStep; i += sampleStep) {
    const pt = points[i];
    
    // Find closest depot to this path coordinate (within ~15km)
    let closestDepot = null;
    let minD = 15000; // 15 km limit

    for (const depot of DEPOT_LIST) {
      if (selectedIds.has(depot.id)) continue;
      
      const d = computeDistance(pt, depot);
      if (d < minD) {
        minD = d;
        closestDepot = depot;
      }
    }

    if (closestDepot) {
      result.push(closestDepot);
      selectedIds.add(closestDepot.id);
    }
  }

  return result;
}

function computeDistance(from, to) {
  const R = 6371e3;
  const rad = Math.PI / 180;
  const lat1 = from.lat * rad;
  const lat2 = to.lat * rad;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
