import React, { useState, useEffect, useMemo } from "react";
import { Compass, Navigation, Bell, AlertTriangle, CloudRain, Shield, Target, User, MapPin } from "lucide-react";
import { useTranslation } from "../i18n";
import KSRTCMap, { getSvgCoords, DEFAULT_CENTER } from "./KSRTCMap";
import { useKSRTCTracker, computeDistance } from "../hooks/useKSRTCTracker";
import { useDirectionsRoute } from "../hooks/useDirectionsRoute";
import { DEPOT_LIST } from "../data/depots";
import { FLEET_TYPES } from "../data/fleet";

// Bounding boxes and coords for High Altitude Ghats
const GHAT_SECTIONS = [
  { id: "wayanad_ghat", name: "Wayanad Lakkidi Ghat Pass", lat: 11.5120, lng: 76.0255, condition: "Thick Fog / Low Visibility", advisory: "Heavy motor vehicles maintain low gear. Speed limit 20 kmph." },
  { id: "munnar_ghat", name: "Munnar Gap Road", lat: 10.0512, lng: 77.0610, condition: "Monsoon Landslide Risk / Light Drizzle", advisory: "Caution recommended during night travel. Watch out for rockfalls." },
  { id: "palakkad_gap", name: "Palakkad Mountain Pass", lat: 10.7510, lng: 76.6520, condition: "High Wind Shear Gusts", advisory: "Hold steering steady. Heavy wind warnings in place for double-decker/sleeper services." }
];

const findPriorStop = (pickup, dest) => {
  if (!pickup) return null;
  let bestStop = null;
  let minDiff = Infinity;
  for (const depot of DEPOT_LIST) {
    if (depot.id === pickup.id || (dest && depot.id === dest.id)) continue;
    const dist = computeDistance(pickup, depot) / 1000; // in km
    if (dist >= 15 && dist <= 50) {
      return depot; // perfect
    }
    if (dist >= 10 && dist < minDiff) {
      minDiff = dist;
      bestStop = depot;
    }
  }
  return bestStop || DEPOT_LIST.find(d => d.id !== pickup.id && (!dest || d.id !== dest.id));
};

const defaultWaypoints = [
  DEPOT_LIST.find(d => d.id === "tvm_central"),
  DEPOT_LIST.find(d => d.id === "kollam"),
  DEPOT_LIST.find(d => d.id === "kottayam"),
  DEPOT_LIST.find(d => d.id === "ernakulam"),
  DEPOT_LIST.find(d => d.id === "thrissur"),
  DEPOT_LIST.find(d => d.id === "kozhikode"),
  DEPOT_LIST.find(d => d.id === "kalpetta")
].filter(Boolean);

export default function LiveTracker({ activeBus, onSetBusActive }) {
  const { t, lang } = useTranslation();
  const localizedName = (item) => {
    if (!item) return "";
    if (lang === "ML") return item.nameMl || item.name;
    if (lang === "HI") return item.nameHi || item.name;
    if (lang === "TA") return item.nameTa || item.name;
    if (lang === "BN") return item.nameBn || item.name;
    return item.name;
  };
  const [bellStops, setBellStops] = useState({}); // Stop PNR/ID -> Boolean
  const [userLocation, setUserLocation] = useState(null);
  const [selectedStop, setSelectedStop] = useState(null);
  const [selectedGhat, setSelectedGhat] = useState(null);
  const [toastMessage, setToastMessage] = useState("");
  const [showToast, setShowToast] = useState(false);
  const [notifyingConductor, setNotifyingConductor] = useState(false);
  const [conductorNotified, setConductorNotified] = useState(false);
  const [routeFromBackend, setRouteFromBackend] = useState(null);
  const [routeError, setRouteError] = useState(null);

  // Search state for live tracking without tickets
  const [originText, setOriginText] = useState("");
  const [destText, setDestText] = useState("");
  const [origin, setOrigin] = useState(null);
  const [destination, setDestination] = useState(null);
  const [showOriginSuggestions, setShowOriginSuggestions] = useState(false);
  const [showDestSuggestions, setShowDestSuggestions] = useState(false);
  const [buses, setBuses] = useState([]);
  const [searched, setSearched] = useState(false);
  const [swapRotation, setSwapRotation] = useState(0);

  const originSuggestions = DEPOT_LIST.filter(d => 
    d.name.toLowerCase().includes(originText.toLowerCase()) ||
    (d.nameMl || "").toLowerCase().includes(originText.toLowerCase())
  ).slice(0, 5);

  const destSuggestions = DEPOT_LIST.filter(d => 
    d.name.toLowerCase().includes(destText.toLowerCase()) ||
    (d.nameMl || "").toLowerCase().includes(destText.toLowerCase())
  ).slice(0, 5);

  const handleSwap = () => {
    setSwapRotation(prev => prev + 180);
    const tempText = originText;
    setOriginText(destText);
    setDestText(tempText);

    const tempDepot = origin;
    setOrigin(destination);
    setDestination(tempDepot);

    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!origin || !destination) return;

    const routeDistance = computeDistance(origin, destination) / 1000 * 1.3; // km
    const routeDuration = Math.round((routeDistance / 55) * 60);

    const formatTime = (totalMinutes) => {
      const dayMinutes = 24 * 60;
      const normalized = ((totalMinutes % dayMinutes) + dayMinutes) % dayMinutes;
      const hh = String(Math.floor(normalized / 60)).padStart(2, "0");
      const mm = String(normalized % 60).padStart(2, "0");
      return `${hh}:${mm}`;
    };

    // Filter fleet types into matching simulated buses
    const availableBuses = FLEET_TYPES.slice(0, 8).map((fleet, idx) => {
      const speed = (fleet.speedMin + fleet.speedMax) / 2;
      const durationHours = routeDistance / speed;
      const durationMinutes = Math.round(durationHours * 60);
      const baseFare = fleet.isFlat ? fleet.flatFare : routeDistance * fleet.ratePerKm;

      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const offsetMinutes = idx * 45 + (idx % 2 === 0 ? 0 : 12);
      const departMinutes = currentMinutes + offsetMinutes - 30; // some started 30 mins ago
      const depTime = formatTime(departMinutes);
      const arrTime = formatTime(departMinutes + durationMinutes);

      // Simulate live tracking outage for every 5th bus or specific bus type
      const gpsOutage = idx % 5 === 4 || fleet.id === "city_circular";

      return {
        id: `bus-track-${fleet.id}-${idx}`,
        fleet,
        depTime,
        arrTime,
        fare: Math.round(baseFare * 1.05),
        duration: durationMinutes,
        busNumber: `KL-15-SW-${1000 + idx}`,
        co2Saved: parseFloat((routeDistance * 0.12).toFixed(1)),
        routeDistanceKm: parseFloat(routeDistance.toFixed(1)),
        routeDurationMin: routeDuration,
        gpsOutage,
        waypoints: [origin, destination]
      };
    });

    setBuses(availableBuses);
    setSearched(true);
  };

  const originDepot = useMemo(() => {
    if (!activeBus) return null;
    const depotFromList = DEPOT_LIST.find(d => d.name === activeBus.origin || d.id === activeBus.originId);
    return activeBus.originLat != null && activeBus.originLng != null
      ? {
          id: activeBus.originId || (depotFromList ? depotFromList.id : "origin"),
          name: activeBus.origin || "Origin",
          nameMl: activeBus.originMl || (depotFromList ? depotFromList.nameMl : ""),
          nameHi: depotFromList ? depotFromList.nameHi : activeBus.origin,
          nameTa: depotFromList ? depotFromList.nameTa : activeBus.origin,
          nameBn: depotFromList ? depotFromList.nameBn : activeBus.origin,
          lat: activeBus.originLat,
          lng: activeBus.originLng
        }
      : null;
  }, [activeBus]);

  const destinationDepot = useMemo(() => {
    if (!activeBus) return null;
    const depotFromList = DEPOT_LIST.find(d => d.name === activeBus.destination || d.id === activeBus.destinationId);
    return activeBus.destinationLat != null && activeBus.destinationLng != null
      ? {
          id: activeBus.destinationId || (depotFromList ? depotFromList.id : "destination"),
          name: activeBus.destination || "Destination",
          nameMl: activeBus.destinationMl || (depotFromList ? depotFromList.nameMl : ""),
          nameHi: depotFromList ? depotFromList.nameHi : activeBus.destination,
          nameTa: depotFromList ? depotFromList.nameTa : activeBus.destination,
          nameBn: depotFromList ? depotFromList.nameBn : activeBus.destination,
          lat: activeBus.destinationLat,
          lng: activeBus.destinationLng
        }
      : null;
  }, [activeBus]);

  const intermediateWaypointsForRoute = useMemo(() => {
    let sourceWaypoints = [];
    if (routeFromBackend && routeFromBackend.routeWaypoints && routeFromBackend.routeWaypoints.length > 0) {
      sourceWaypoints = routeFromBackend.routeWaypoints;
    } else if (activeBus && activeBus.waypoints && activeBus.waypoints.length > 0) {
      sourceWaypoints = activeBus.waypoints;
    } else {
      sourceWaypoints = defaultWaypoints;
    }
    
    // Filter out origin and destination from intermediate list
    return sourceWaypoints.filter(w => 
      w.id !== originDepot?.id && w.id !== destinationDepot?.id
    );
  }, [routeFromBackend, activeBus?.waypoints, originDepot?.id, destinationDepot?.id]);

  const { routePolyline: computedRoutePolyline, waypoints: computedRouteWaypoints } = useDirectionsRoute(originDepot, destinationDepot, intermediateWaypointsForRoute);

  const routeWaypoints = useMemo(() => {
    const priorDepot = originDepot ? findPriorStop(originDepot, destinationDepot) : null;
    const dynamicWaypoints = [];
    if (priorDepot) dynamicWaypoints.push(priorDepot);
    if (originDepot) dynamicWaypoints.push(originDepot);
    if (destinationDepot) dynamicWaypoints.push(destinationDepot);

    return (dynamicWaypoints.length >= 2)
      ? dynamicWaypoints
      : (computedRouteWaypoints && computedRouteWaypoints.length > 0)
        ? computedRouteWaypoints
        : routeFromBackend && routeFromBackend.routeWaypoints && routeFromBackend.routeWaypoints.length > 0
          ? routeFromBackend.routeWaypoints
          : activeBus && activeBus.waypoints && activeBus.waypoints.length > 0
            ? activeBus.waypoints
            : defaultWaypoints;
  }, [originDepot, destinationDepot, computedRouteWaypoints, routeFromBackend, activeBus?.waypoints]);

  const routePoints = useMemo(() => {
    return (computedRoutePolyline && computedRoutePolyline.length > 0)
      ? computedRoutePolyline
      : routeWaypoints;
  }, [computedRoutePolyline, routeWaypoints]);

  const busSpeedKmph = activeBus && activeBus.fleet ? (activeBus.fleet.speedMin + activeBus.fleet.speedMax) / 2 : 65;

  useEffect(() => {
    let active = true;
    if (!activeBus || !activeBus.pnr) {
      setRouteFromBackend(null);
      setRouteError(null);
      return;
    }

    const loadRoute = async () => {
      try {
        const response = await fetch(`/api/track/${activeBus.pnr}`);
        if (!active) return;
        if (!response.ok) {
          throw new Error(`Track endpoint returned ${response.status}`);
        }
        const data = await response.json();
        setRouteFromBackend(data);
        setRouteError(null);
      } catch (error) {
        if (!active) return;
        console.warn("Failed to load backend route data", error);
        setRouteFromBackend(null);
        setRouteError("Unable to load backend tracking data.");
      }
    };

    loadRoute();

    return () => {
      active = false;
    };
  }, [activeBus?.pnr]);

  // Execute tracker hook simulation
  const {
    position,
    bearing,
    speed,
    nextStop,
    distanceRemaining,
    eta,
    currentWaypointIdx
  } = useKSRTCTracker(routeWaypoints, busSpeedKmph, !!activeBus);

  // Search input check
  if (!activeBus) {
    return (
      <div style={{ padding: "16px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "16px", paddingBottom: "max(16px, env(safe-area-inset-bottom))" }}>
        {/* Greetings / Title */}
        <div style={{ padding: "8px 4px 4px 4px" }}>
          <div style={{ fontSize: "11px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.12em", color: "var(--text-muted)" }}>
            REAL-TIME TRACKING · {t("live_track")}
          </div>
          <div className="display-title" style={{ marginTop: "4px", fontSize: "24px" }}>
            {t("live_track")}
          </div>
          <p style={{ margin: "6px 0 0 0", fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {lang === "EN" ? "Select a pickup point and destination to find scheduled buses and follow their live location." : t("search_buses")}
          </p>
        </div>

        {/* Search Panel Card */}
        <div className="ksrtc-card card-level-3">
          <form onSubmit={handleSearch} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {/* FROM input */}
            <div style={{ position: "relative" }}>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px", display: "block" }}>{t("origin")}</label>
              <div style={{ display: "flex", alignItems: "center", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", height: "52px", backgroundColor: "var(--surface-2)" }}>
                <MapPin size={16} color="var(--ksrtc-red)" style={{ marginRight: "8px" }} />
                <input
                  type="text"
                  placeholder={t("search_origin_depot") || "Search pickup depot..."}
                  value={originText}
                  onChange={(e) => {
                    setOriginText(e.target.value);
                    setShowOriginSuggestions(true);
                  }}
                  onFocus={() => setShowOriginSuggestions(true)}
                  style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "14px", height: "100%", padding: 0 }}
                />
              </div>
              {showOriginSuggestions && originSuggestions.length > 0 && (
                <div className="card-level-2" style={{ position: "absolute", width: "100%", zIndex: 50, marginTop: "4px", maxHeight: "150px", overflowY: "auto", border: "1px solid var(--border)", borderRadius: "8px" }}>
                  {originSuggestions.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => {
                        setOrigin(d);
                        setOriginText(d.name);
                        setShowOriginSuggestions(false);
                      }}
                      style={{ padding: "10px 12px", cursor: "pointer", borderBottom: "0.5px solid var(--border-muted)", fontSize: "13px" }}
                    >
                      {d.name}{lang !== "EN" && (
                        <span style={{ fontSize: "10px", color: "var(--text-muted)" }}> ({localizedName(d)})</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Swap Row */}
            <div style={{ position: "relative", height: "8px", margin: "12px 0", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: "100%", borderTop: "1.5px dotted var(--border)", opacity: 0.6 }} />
              <button
                type="button"
                onClick={handleSwap}
                className="btn-icon"
                style={{
                  position: "absolute",
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  transform: `rotate(${swapRotation}deg)`,
                  transition: "transform 250ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                  backgroundColor: "var(--surface-1)",
                  border: "0.5px solid var(--border)",
                  color: "var(--text-secondary)",
                  zIndex: 10
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 16V4M7 4L3 8M7 4L11 8M17 8v12M17 20l-4-4M17 20l4-4" />
                </svg>
              </button>
            </div>

            {/* TO input */}
            <div style={{ position: "relative" }}>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px", display: "block" }}>{t("destination")}</label>
              <div style={{ display: "flex", alignItems: "center", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", height: "52px", backgroundColor: "var(--surface-2)" }}>
                <MapPin size={16} color="var(--ksrtc-red)" style={{ marginRight: "8px" }} />
                <input
                  type="text"
                  placeholder={t("search_destination") || "Search destination depot..."}
                  value={destText}
                  onChange={(e) => {
                    setDestText(e.target.value);
                    setShowDestSuggestions(true);
                  }}
                  onFocus={() => setShowDestSuggestions(true)}
                  style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "14px", height: "100%", padding: 0 }}
                />
              </div>
              {showDestSuggestions && destSuggestions.length > 0 && (
                <div className="card-level-2" style={{ position: "absolute", width: "100%", zIndex: 50, marginTop: "4px", maxHeight: "150px", overflowY: "auto", border: "1px solid var(--border)", borderRadius: "8px" }}>
                  {destSuggestions.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => {
                        setDestination(d);
                        setDestText(d.name);
                        setShowDestSuggestions(false);
                      }}
                      style={{ padding: "10px 12px", cursor: "pointer", borderBottom: "0.5px solid var(--border-muted)", fontSize: "13px" }}
                    >
                      {d.name}{lang !== "EN" && (
                        <span style={{ fontSize: "10px", color: "var(--text-muted)" }}> ({localizedName(d)})</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button type="submit" className="btn-primary" style={{ marginTop: "12px", gap: "8px" }}>
              <Compass size={16} />
              {t("search_buses")}
            </button>
          </form>
        </div>

        {/* Results List */}
        {searched && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "4px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "bold", borderBottom: "0.5px solid var(--border)", paddingBottom: "6px", color: "var(--text-primary)" }}>
              Scheduled & Live Fleet
            </h3>
            {buses.length === 0 ? (
              <div style={{ textAlign: "center", padding: "24px", color: "var(--text-muted)" }}>
                Live tracking is currently unavailable for this bus.
              </div>
            ) : (
              buses.map((bus) => (
                <div 
                  key={bus.id} 
                  className="ksrtc-card card-level-1" 
                  style={{ 
                    display: "flex", 
                    flexDirection: "column", 
                    gap: "8px", 
                    borderLeft: bus.fleet.swift ? "3px solid #C62828" : "3px solid var(--border)" 
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "var(--radius-pill)",
                      backgroundColor: bus.fleet.swift ? "rgba(198,40,40,0.10)" : "var(--surface-2)",
                      color: bus.fleet.swift ? "#C62828" : "var(--text-muted)",
                      border: bus.fleet.swift ? "0.5px solid rgba(198,40,40,0.3)" : "0.5px solid var(--border-muted)"
                    }}>
                      {bus.fleet.swift ? "✨ SWIFT " : ""}{bus.fleet.name.toUpperCase()}
                    </span>
                    <span className="font-mono" style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {bus.busNumber}
                    </span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-primary)" }}>{origin.name}</span>
                      <div className="font-mono" style={{ fontSize: "11px", color: "var(--ksrtc-red)", marginTop: "2px" }}>{bus.depTime}</div>
                    </div>
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", margin: "0 12px" }}>
                      <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{Math.floor(bus.duration / 60)}h {bus.duration % 60}m</span>
                      <div style={{ width: "100%", borderTop: "1px dashed var(--border-muted)", marginTop: "4px" }} />
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-primary)" }}>{destination.name}</span>
                      <div className="font-mono" style={{ fontSize: "11px", color: "var(--ksrtc-red)", marginTop: "2px" }}>{bus.arrTime}</div>
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "0.5px solid var(--border-muted)", paddingTop: "8px", marginTop: "4px" }}>
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      {bus.gpsOutage ? (
                        <span style={{ fontSize: "10px", color: "var(--text-muted)", backgroundColor: "var(--surface-2)", padding: "2px 6px", borderRadius: "4px" }}>
                          ⚠️ No Live GPS
                        </span>
                      ) : (
                        <span style={{ fontSize: "10px", color: "#30D158", backgroundColor: "rgba(48,209,88,0.1)", padding: "2px 6px", borderRadius: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                          <span className="pulse-red-dot" style={{ width: "5px", height: "5px", backgroundColor: "#30D158" }} /> GPS Live
                        </span>
                      )}
                    </div>
                    <button
                      className="btn-gold"
                      style={{ height: "30px", padding: "0 14px", width: "auto", fontSize: "11px" }}
                      onClick={() => {
                        onSetBusActive({
                          ...bus,
                          origin: origin.name,
                          originMl: origin.nameMl,
                          originLat: origin.lat,
                          originLng: origin.lng,
                          destination: destination.name,
                          destinationMl: destination.nameMl,
                          destinationLat: destination.lat,
                          destinationLng: destination.lng
                        });
                      }}
                    >
                      Track Live
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // Friendly fallback message if outage is simulated
  if (activeBus && activeBus.gpsOutage) {
    return (
      <div style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, minHeight: "280px" }}>
        <div style={{ maxWidth: "420px", textAlign: "center", padding: "24px", borderRadius: "18px", border: "1px solid var(--border)", backgroundColor: "var(--surface-2)" }}>
          <AlertTriangle size={40} color="var(--ksrtc-red)" style={{ marginBottom: "12px", marginLeft: "auto", marginRight: "auto" }} />
          <h2 style={{ margin: 0, fontSize: "18px", color: "var(--text-primary)", fontWeight: 700 }}>Live Tracking Unavailable</h2>
          <p style={{ marginTop: "10px", fontSize: "14px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
            Live tracking is currently unavailable for this bus.
          </p>
          <button className="btn-secondary" style={{ marginTop: "16px", width: "auto", marginLeft: "auto", marginRight: "auto" }} onClick={() => onSetBusActive(null)}>
            Track Another Bus
          </button>
        </div>
      </div>
    );
  }

  // User location hook
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => console.log("User geolocation disabled or blocked.", err)
      );
    }
  }, []);

  // Proximity alerts: User near a bus stop (<500m) or bus near user's selected bell notify stop
  useEffect(() => {
    if (!position) return;

    // Check if bus is near any stop that has notifications enabled
    routeWaypoints.forEach((stop) => {
      if (bellStops[stop.id]) {
        const d = computeDistance(position, stop);
        if (d < 1000) { // Under 1 km proximity
          triggerAlert(`Bus is approaching your notified stop: ${stop.name}!`);
          setBellStops((prev) => ({ ...prev, [stop.id]: false })); // Reset notification
        }
      }
    });

    // Check if user is near any route stops (<500m)
    if (userLocation) {
      routeWaypoints.forEach((stop) => {
        const d = computeDistance(userLocation, stop);
        if (d < 500) {
          // Use localized bracketed label when available
          triggerAlert(`You are near ${stop.name}${lang !== "EN" ? ` (${lang === "ML" ? (stop.nameMl || stop.name) : lang === "HI" ? (stop.nameHi || stop.name) : lang === "TA" ? (stop.nameTa || stop.name) : lang === "BN" ? (stop.nameBn || stop.name) : stop.name})` : ""}`);
        }
      });
    }
  }, [position, userLocation, bellStops, routeWaypoints]);

  const triggerAlert = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    if (navigator.vibrate) {
      navigator.vibrate([200, 100, 200]);
    }
    setTimeout(() => {
      setShowToast(false);
    }, 4500);
  };

  const handlePanToUser = () => {
    if (userLocation) {
      triggerAlert("Centering on passenger location.");
    } else {
      // Setup mock user location near Ernakulam if native GPS blocked
      setUserLocation({ lat: 9.9820, lng: 76.2995 });
      triggerAlert("Simulated user location centered.");
    }
  };

  const toggleBell = (stopId, stopName = "this stop") => {
    const isEnabling = !bellStops[stopId];
    setBellStops(prev => ({
      ...prev,
      [stopId]: isEnabling
    }));
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
    triggerAlert(isEnabling ? `🔔 Alert enabled for ${stopName}!` : `🔕 Alert disabled for ${stopName}.`);
  };

  const handleNotifyConductor = () => {
    setNotifyingConductor(true);
    setTimeout(() => {
      setNotifyingConductor(false);
      setConductorNotified(true);
      const pickupDepot = activeBus && activeBus.origin ? activeBus.origin : (routeWaypoints[0] ? routeWaypoints[0].name : "Pickup Depot");
      triggerAlert(`Conductor notified: Passenger is waiting at ${pickupDepot}!`);
    }, 2000);
  };

  // Compile stops categories
  const stopsInfo = routeWaypoints.map((stop, idx) => {
    const isCompleted = idx < currentWaypointIdx;
    const isNext = idx === currentWaypointIdx;
    const isUpcoming = idx > currentWaypointIdx;
    
    // Calculate spherical distance from current bus position
    let distanceM = 0;
    if (position) {
      distanceM = computeDistance(position, stop);
    }

    return {
      ...stop,
      isCompleted,
      isNext,
      isUpcoming,
      distanceKm: parseFloat((distanceM / 1000).toFixed(1)),
      etaMin: Math.round((distanceM / 1000) / busSpeedKmph * 60)
    };
  });

  const mlDelayMin = selectedGhat ? 25 : 0;
  const totalEtaMinutes = (eta || 0) + mlDelayMin;
  
  const getETAClockTime = (etaMin) => {
    if (!etaMin) return "0:00";
    const now = new Date();
    const etaDate = new Date(now.getTime() + etaMin * 60000);
    const hrs = etaDate.getHours().toString().padStart(2, '0');
    const mins = etaDate.getMinutes().toString().padStart(2, '0');
    return `${hrs}:${mins}`;
  };

  const etaDisplay = getETAClockTime(totalEtaMinutes);

  const routeProgressText = (position && originDepot && destinationDepot)
    ? (currentWaypointIdx === 0
      ? `Approaching Pickup (${(computeDistance(position, originDepot) / 1000).toFixed(1)} km away)`
      : currentWaypointIdx === 1
        ? "At Pickup Point / Boarding"
        : `En Route to Destination (${(computeDistance(position, destinationDepot) / 1000).toFixed(1)} km remaining)`)
    : "Live";

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, overflowY: "auto", paddingBottom: "max(32px, env(safe-area-inset-bottom))" }}>
      {/* Active Bus Tracking Header */}
      <div className="glass" style={{ display: "flex", alignItems: "center", gap: "12px", padding: "12px 16px", borderBottom: "1px solid var(--border)", backgroundColor: "var(--surface-2)" }}>
        <button 
          className="btn-secondary" 
          style={{ width: "auto", height: "30px", padding: "0 10px", fontSize: "11px" }}
          onClick={() => onSetBusActive(null)}
        >
          &larr; Back
        </button>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            Tracking {activeBus.fleet ? activeBus.fleet.name : "Bus"}
          </h2>
          <span style={{ fontSize: "10px", color: "var(--text-secondary)", display: "block" }}>
            {activeBus.origin} &rarr; {activeBus.destination} | {routeProgressText}
          </span>
        </div>
      </div>

      {/* Centered Notification Toast */}
      {showToast && (
        <div className="glass" style={{ position: "absolute", top: 70, left: 16, right: 16, zIndex: 99, padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--kasavu-gold)", color: "#FFFFFF", fontSize: "12px", display: "flex", alignItems: "center", gap: 10 }}>
          <Shield size={16} color="var(--kasavu-gold)" className="pulse-amber" style={{ borderRadius: "50%" }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {routeError && (
        <div className="glass" style={{ position: "absolute", top: 130, left: 16, right: 16, zIndex: 99, padding: "10px 14px", borderRadius: "8px", border: "1px solid rgba(255,153,0,0.6)", backgroundColor: "rgba(255, 236, 179, 0.95)", color: "#5a3e00", fontSize: "12px", display: "flex", alignItems: "center", gap: 10 }}>
          <AlertTriangle size={16} color="#b45309" />
          <span>{routeError}</span>
        </div>
      )}

      {/* Tracker Map View (height: 55vw, max 260px) */}
      <div style={{ position: "relative" }}>
        <KSRTCMap
          height="240px"
          center={position || DEFAULT_CENTER}
          zoom={14}
          activeBus={{ position, bearing, waypoints: routeWaypoints }}
          routePoints={routePoints}
          depots={routeWaypoints}
        />
        
        {/* Near Me / GPS Reset Button */}
        <button
          onClick={handlePanToUser}
          className="glass"
          style={{
            position: "absolute",
            bottom: 12,
            right: 12,
            zIndex: 10,
            width: "36px",
            height: "36px",
            borderRadius: "50%",
            border: "1px solid var(--card-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "var(--kasavu-gold)"
          }}
        >
          <Target size={18} />
        </button>
      </div>

      {/* Telemetry HUD Panel */}
      <div className="ksrtc-card card-level-3" style={{ margin: "12px", display: "flex", flexDirection: "column", gap: "12px", padding: "16px" }}>
        {/* Speedometer and Stats row side by side */}
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          {/* Speedometer */}
          <div style={{ position: "relative", width: "140px", height: "80px", flexShrink: 0 }}>
            <svg width="140" height="80" viewBox="0 0 140 80">
              <path
                d="M 10,70 A 60,60 0 0,1 130,70"
                fill="none"
                stroke="var(--border-muted)"
                strokeWidth="6"
                strokeLinecap="round"
              />
              <path
                d="M 10,70 A 60,60 0 0,1 130,70"
                fill="none"
                stroke="#C62828"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={Math.PI * 60}
                strokeDashoffset={Math.PI * 60 * (1 - Math.min((speed || 0) / 120, 1))}
                style={{ transition: "stroke-dashoffset 0.5s ease-out" }}
              />
            </svg>
            <div style={{ position: "absolute", top: "35px", left: 0, right: 0, textAlign: "center" }}>
              <div className="font-mono" style={{ fontSize: "28px", fontWeight: 700, color: "var(--text-primary)", lineHeight: 1 }}>
                {speed || 0}
              </div>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                kmph
              </div>
            </div>
          </div>

          {/* STAT ROW (2 level-1 cards, horizontal) */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              <div className="ksrtc-card card-level-1" style={{ flex: 1, padding: "8px", textAlign: "center" }}>
                <div className="font-mono" style={{ fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)" }}>
                  {distanceRemaining ? distanceRemaining.toFixed(1) : 0} km
                </div>
                <div style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: "var(--font-body)", marginTop: "2px" }}>
                  remaining
                </div>
              </div>
              <div className="ksrtc-card card-level-1" style={{ flex: 1, padding: "6px 8px", textAlign: "center", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
                <div className="font-mono" style={{ fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)" }}>
                  {etaDisplay}
                </div>
                <div style={{ fontSize: "9px", color: "var(--text-muted)", fontFamily: "var(--font-body)", marginTop: "2px" }}>
                  ETA
                </div>
                <div style={{ fontSize: "8px", color: selectedGhat ? "var(--ksrtc-red)" : "#30D158", fontWeight: "bold", marginTop: "3px" }}>
                  {selectedGhat ? `🧠 ML Delay: +${mlDelayMin}m (Fog/Rain Alert)` : "🧠 ML ETA: Stable"}
                </div>
              </div>
            </div>

            {/* Pickup Point ETA */}
            {originDepot && (
              <div className="ksrtc-card card-level-1" style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 500 }}>
                  PICKUP ARRIVAL ({localizedName(originDepot)})
                </div>
                {currentWaypointIdx === 0 ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="font-mono" style={{ fontSize: "13px", fontWeight: "bold", color: "var(--ksrtc-red)" }}>
                      {getETAClockTime(Math.round((position ? computeDistance(position, originDepot) : 0) / 1000 / busSpeedKmph * 60))}
                    </span>
                    <span style={{ fontSize: "10px", color: "var(--text-secondary)" }}>
                      in {Math.round((position ? computeDistance(position, originDepot) : 0) / 1000 / busSpeedKmph * 60)} mins ({(position ? computeDistance(position, originDepot) / 1000 : 0).toFixed(1)} km)
                    </span>
                  </div>
                ) : (
                  <div style={{ fontSize: "13px", fontWeight: "bold", color: "#30D158" }}>
                    ✅ Arrived / Boarded
                  </div>
                )}
              </div>
            )}

            {/* Next Stop inside HUD Panel */}
            <div className="ksrtc-card card-level-1" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 500 }}>NEXT STOP</div>
                <div style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: "2px" }}>
                  {stopsInfo[currentWaypointIdx] ? localizedName(stopsInfo[currentWaypointIdx]) : nextStop}
                </div>
              </div>
              <button
                onClick={() => {
                  const currentStop = stopsInfo[currentWaypointIdx];
                  if (currentStop) {
                    toggleBell(currentStop.id, localizedName(currentStop));
                  }
                }}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: "4px",
                  borderRadius: "50%",
                  backgroundColor: stopsInfo[currentWaypointIdx] && bellStops[stopsInfo[currentWaypointIdx].id] ? "rgba(198,40,40,0.12)" : "transparent",
                  color: stopsInfo[currentWaypointIdx] && bellStops[stopsInfo[currentWaypointIdx].id] ? "var(--ksrtc-red)" : "var(--text-muted)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0
                }}
              >
                <Bell size={14} fill={stopsInfo[currentWaypointIdx] && bellStops[stopsInfo[currentWaypointIdx].id] ? "var(--ksrtc-red)" : "none"} />
              </button>
            </div>

            {/* Notify Conductor button */}
            {activeBus && (
              <div style={{ borderTop: "0.5px solid var(--border-muted)", paddingTop: "12px", marginTop: "4px" }}>
                {notifyingConductor ? (
                  <button className="btn-secondary" style={{ width: "100%", height: "40px", cursor: "not-allowed", opacity: 0.8, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }} disabled>
                    <span style={{ display: "inline-block", width: "14px", height: "14px", border: "2px solid var(--text-muted)", borderTopColor: "var(--ksrtc-red)", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
                    Sending pickup signal...
                  </button>
                ) : conductorNotified ? (
                  <button className="btn-secondary" style={{ width: "100%", height: "40px", borderColor: "#30D158", color: "#30D158", cursor: "default", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }} onClick={() => {}}>
                    <span>✅ Conductor Notified</span>
                  </button>
                ) : (
                  <button className="btn-primary" style={{ width: "100%", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }} onClick={handleNotifyConductor}>
                    <span>📢 Notify Conductor (Pickup Point)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ghat Section Warnings Overlay list */}
      <div style={{ padding: "0 12px", marginBottom: "8px" }}>
        <h4 style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 500, letterSpacing: "0.08em" }}>HIGH ALTITUDE WEATHER MONITOR</h4>
        <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "6px" }}>
          {GHAT_SECTIONS.map((ghat) => (
            <button
              key={ghat.id}
              onClick={() => setSelectedGhat(ghat)}
              className="btn-ghost-chip"
              style={{
                borderColor: selectedGhat && selectedGhat.id === ghat.id ? "var(--ksrtc-red)" : "var(--border-muted)",
                color: selectedGhat && selectedGhat.id === ghat.id ? "var(--ksrtc-red)" : "var(--text-secondary)",
                whiteSpace: "nowrap"
              }}
            >
              <CloudRain size={12} color={selectedGhat && selectedGhat.id === ghat.id ? "var(--ksrtc-red)" : "var(--text-muted)"} />
              <span>{ghat.name.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Waypoint Stop-by-Stop timeline scroll */}
      <div style={{ padding: "0 12px 12px 12px", display: "flex", flexDirection: "column" }}>
        <h4 style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "12px", fontWeight: 500, letterSpacing: "0.08em" }}>
          TRIP TIMELINE · വഴി
        </h4>
        
        <div className="ksrtc-card card-level-1" style={{ display: "flex", alignItems: "center", overflowX: "auto", padding: "24px 16px", minHeight: "120px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "36px", position: "relative" }}>
            {stopsInfo.map((stop, idx) => {
              const isCurrent = idx === currentWaypointIdx;
              const isPassed = idx < currentWaypointIdx;
              const isUpcoming = idx > currentWaypointIdx;

              return (
                <div key={stop.id} style={{ display: "flex", alignItems: "center", position: "relative", flexShrink: 0 }}>
                  {/* Connector line to next stop */}
                  {idx < stopsInfo.length - 1 && (
                    <div style={{
                      position: "absolute",
                      left: isCurrent ? "12px" : "10px",
                      width: "56px",
                      height: "1px",
                      borderTop: isPassed ? "1.5px solid var(--carbon-600)" : "1.5px dashed var(--carbon-500)",
                      zIndex: 1
                    }} />
                  )}

                  {/* Node */}
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", zIndex: 2 }}>
                    {/* Bell alarm toggle / Status */}
                    <div style={{ height: "18px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "4px" }}>
                      {isPassed ? (
                        <span style={{ fontSize: "9px", color: "var(--success)" }}>✓</span>
                      ) : (
                        <button
                          onClick={() => toggleBell(stop.id, localizedName(stop))}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "2px",
                            borderRadius: "50%",
                            backgroundColor: bellStops[stop.id] ? "rgba(198,40,40,0.12)" : "transparent",
                            color: bellStops[stop.id] ? "var(--ksrtc-red)" : "var(--text-muted)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            transition: "all 150ms ease"
                          }}
                        >
                          <Bell size={10} fill={bellStops[stop.id] ? "var(--ksrtc-red)" : "none"} />
                        </button>
                      )}
                    </div>
                    <div style={{
                      width: isCurrent ? "10px" : "8px",
                      height: isCurrent ? "10px" : "8px",
                      borderRadius: "50%",
                      backgroundColor: isPassed ? "var(--carbon-600)" : isCurrent ? "#C62828" : "transparent",
                      border: isUpcoming ? "1.5px solid var(--carbon-500)" : "none",
                      boxShadow: isCurrent ? "0 0 0 3px rgba(198,40,40,0.3)" : "none",
                      transition: "all 200ms ease"
                    }} />
                    <span style={{
                      fontSize: "9px",
                      fontFamily: "var(--font-body)",
                      color: isCurrent ? "var(--ksrtc-red)" : "var(--text-muted)",
                      fontWeight: isCurrent ? "bold" : "normal",
                      marginTop: "6px",
                      whiteSpace: "nowrap"
                    }}>
                      {localizedName(stop)}
                    </span>
                    {!isPassed && (
                      <span style={{ fontSize: "8px", color: "var(--text-muted)", fontFamily: "var(--font-mono)", marginTop: "2px" }}>
                        +{stop.distanceKm}km
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ghat Info Drawer / Modal */}
      {selectedGhat && (
        <div style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          borderTop: "2px solid var(--ksrtc-red)",
          borderRadius: "16px 16px 0 0",
          backgroundColor: "var(--surface-2)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)"
        }}>
          <div style={{ padding: "16px", position: "relative" }}>
            <button
              onClick={() => setSelectedGhat(null)}
              style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", color: "var(--text-muted)", fontSize: "18px", cursor: "pointer" }}
            >
              ×
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: "8px" }}>
              <AlertTriangle size={18} color="var(--ksrtc-red)" />
              <h3 style={{ fontSize: "14px", color: "var(--ksrtc-red)", fontWeight: "bold" }}>{selectedGhat.name} Alert</h3>
            </div>
            <div style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "6px" }}>
              <strong>Condition:</strong> <span style={{ color: "var(--ksrtc-red)", fontWeight: "bold" }}>{selectedGhat.condition}</span>
            </div>
            <p style={{ fontSize: "11px", color: "var(--text-muted)", lineHeight: 1.4 }}>
              <strong>Control Room Advisory:</strong> {selectedGhat.advisory}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
