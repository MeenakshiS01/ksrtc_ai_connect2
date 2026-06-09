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

    const fetchDirections = async () => {
      // Try Google Directions first if available
      if (routesLib && window.google && window.google.maps) {
        try {
          const result = await new Promise((resolve, reject) => {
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
                  resolve(result);
                } else {
                  reject(status);
                }
              }
            );
          });

          const routePoints = result.routes[0].overview_path.map((p) => ({
            lat: p.lat(),
            lng: p.lng()
          }));

          let totalDistance = 0;
          let totalDuration = 0;
          result.routes[0].legs.forEach(leg => {
            totalDistance += leg.distance.value;
            totalDuration += leg.duration.value;
          });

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
          return;
        } catch (status) {
          console.warn("Google Directions failed, trying OSRM fallback.", status);
        }
      }

      // OSRM Fallback — free, accurate driving routes
      try {
        const osrmRoute = await fetchOSRMRoute(originDepot, destinationDepot);
        const routeWaypoints = [
          originDepot,
          ...findDepotsAlongPath(osrmRoute.routePolyline, originDepot, destinationDepot),
          destinationDepot
        ];
        const compiledData = {
          ...osrmRoute,
          waypoints: routeWaypoints,
          bounds: null,
          loading: false,
          error: null
        };
        cache.current[cacheKey] = compiledData;
        setRouteData(compiledData);
      } catch (err) {
        console.warn("OSRM also failed, using Haversine fallback.", err);
        const haversineFallback = generateHaversineFallback(originDepot, destinationDepot);
        cache.current[cacheKey] = haversineFallback;
        setRouteData(haversineFallback);
      }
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

// Fetch a driving route from the free OSRM public API
async function fetchOSRMRoute(origin, dest) {
  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`OSRM HTTP ${response.status}`);
  const data = await response.json();
  if (data.code !== "Ok" || !data.routes || data.routes.length === 0) {
    throw new Error("OSRM returned no routes");
  }

  const route = data.routes[0];
  // OSRM GeoJSON coordinates are [lng, lat] — convert to {lat, lng}
  const routePolyline = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
  const distanceKm = parseFloat((route.distance / 1000).toFixed(1));
  const durationMin = Math.round(route.duration / 60);

  return { routePolyline, distanceKm, durationMin };
}

// Last-resort fallback using Haversine formula (no API needed)
function generateHaversineFallback(origin, dest) {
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
  const distanceKm = parseFloat((straightLineD * 1.35).toFixed(1));
  const durationMin = Math.round((distanceKm / 50) * 60);

  // Simple interpolated polyline for map display
  const routePolyline = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    routePolyline.push({
      lat: origin.lat + (dest.lat - origin.lat) * t,
      lng: origin.lng + (dest.lng - origin.lng) * t
    });
  }

  const midDepots = DEPOT_LIST.filter(
    (d) => d.id !== origin.id && d.id !== dest.id
  )
    .map(d => ({
      ...d,
      dist: Math.abs(d.lat - (origin.lat + dest.lat) / 2) + Math.abs(d.lng - (origin.lng + dest.lng) / 2)
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3);

  return {
    routePolyline,
    distanceKm,
    durationMin,
    waypoints: [origin, ...midDepots, dest],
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
