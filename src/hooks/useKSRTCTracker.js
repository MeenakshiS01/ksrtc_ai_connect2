import { useState, useEffect, useRef } from "react";

// Haversine fallback for distance
export function computeDistance(from, to) {
  if (window.google && window.google.maps && window.google.maps.geometry && window.google.maps.geometry.spherical) {
    const p1 = new window.google.maps.LatLng(from.lat, from.lng);
    const p2 = new window.google.maps.LatLng(to.lat, to.lng);
    return window.google.maps.geometry.spherical.computeDistanceBetween(p1, p2);
  }
  const R = 6371e3; // meters
  const rad = Math.PI / 180;
  const lat1 = from.lat * rad;
  const lat2 = to.lat * rad;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Fallback for bearing
export function computeHeading(from, to) {
  if (window.google && window.google.maps && window.google.maps.geometry && window.google.maps.geometry.spherical) {
    const p1 = new window.google.maps.LatLng(from.lat, from.lng);
    const p2 = new window.google.maps.LatLng(to.lat, to.lng);
    return window.google.maps.geometry.spherical.computeHeading(p1, p2);
  }
  const rad = Math.PI / 180;
  const dLng = (to.lng - from.lng) * rad;
  const lat1 = from.lat * rad;
  const lat2 = to.lat * rad;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

export function useKSRTCTracker(routeWaypoints, speedKmph = 60, isActive = false) {
  const [position, setPosition] = useState(null);
  const [bearing, setBearing] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [currentWaypointIdx, setCurrentWaypointIdx] = useState(0);
  const [distanceRemaining, setDistanceRemaining] = useState(0);
  const [eta, setEta] = useState(0);

  const animationRef = useRef(null);
  const targetPosRef = useRef(null);
  const currentPosRef = useRef(null);
  const interpolationStartRef = useRef(0);
  const durationMsRef = useRef(3000); // 3-second simulation step duration

  useEffect(() => {
    if (!routeWaypoints || routeWaypoints.length < 2 || !isActive) {
      setPosition(null);
      setBearing(0);
      setSpeed(0);
      setCurrentWaypointIdx(0);
      return;
    }

    // Initialize position at first waypoint
    const startPt = routeWaypoints[0];
    setPosition(startPt);
    currentPosRef.current = startPt;
    targetPosRef.current = routeWaypoints[1];
    setCurrentWaypointIdx(0);
    setBearing(computeHeading(startPt, routeWaypoints[1]));
    setSpeed(speedKmph);

    // Calculate total initial route distance
    let totalD = 0;
    for (let i = 0; i < routeWaypoints.length - 1; i++) {
      totalD += computeDistance(routeWaypoints[i], routeWaypoints[i+1]);
    }
    setDistanceRemaining(totalD / 1000); // km
    setEta(Math.round((totalD / 1000) / speedKmph * 60)); // minutes
  }, [routeWaypoints, speedKmph, isActive]);

  useEffect(() => {
    if (!routeWaypoints || routeWaypoints.length < 2 || !isActive || currentWaypointIdx >= routeWaypoints.length - 1) {
      return;
    }

    let intervalId;

    const tick = () => {
      setCurrentWaypointIdx((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= routeWaypoints.length) {
          // Finished route
          setSpeed(0);
          return prevIdx;
        }

        const currentPt = routeWaypoints[prevIdx];
        const nextPt = routeWaypoints[nextIdx];

        currentPosRef.current = currentPt;
        targetPosRef.current = nextPt;
        interpolationStartRef.current = performance.now();

        // Calculate bearing
        const head = computeHeading(currentPt, nextPt);
        setBearing(head);

        // Fluctuate speed slightly around selected fleet profile
        const variance = (Math.random() - 0.5) * 10;
        setSpeed(Math.max(25, Math.round(speedKmph + variance)));

        // Update remaining distance and ETA
        let remD = computeDistance(currentPosRef.current, nextPt);
        for (let i = nextIdx; i < routeWaypoints.length - 1; i++) {
          remD += computeDistance(routeWaypoints[i], routeWaypoints[i+1]);
        }
        setDistanceRemaining(remD / 1000);
        setEta(Math.round((remD / 1000) / speedKmph * 60));

        return nextIdx;
      });
    };

    // Trigger tick every 3 seconds to move to the next segment
    intervalId = setInterval(tick, 3000);

    // Continuous smooth animation between ticks
    const animate = (time) => {
      if (!currentPosRef.current || !targetPosRef.current) return;

      const elapsed = time - interpolationStartRef.current;
      const progress = Math.min(1, elapsed / durationMsRef.current);

      const lat = currentPosRef.current.lat + (targetPosRef.current.lat - currentPosRef.current.lat) * progress;
      const lng = currentPosRef.current.lng + (targetPosRef.current.lng - currentPosRef.current.lng) * progress;

      setPosition({ lat, lng });

      if (progress < 1) {
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    interpolationStartRef.current = performance.now();
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      clearInterval(intervalId);
      cancelAnimationFrame(animationRef.current);
    };
  }, [routeWaypoints, speedKmph, isActive, currentWaypointIdx]);

  const nextStop = routeWaypoints && routeWaypoints[currentWaypointIdx + 1] 
    ? routeWaypoints[currentWaypointIdx + 1].name 
    : "Terminal";

  return {
    position,
    bearing,
    speed,
    nextStop,
    distanceRemaining,
    eta,
    currentWaypointIdx
  };
}
