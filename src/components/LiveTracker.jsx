import React, { useState, useEffect } from "react";
import { Compass, Navigation, Bell, AlertTriangle, CloudRain, Shield, Target, User } from "lucide-react";
import { useTranslation } from "../i18n";
import KSRTCMap, { getSvgCoords, DEFAULT_CENTER } from "./KSRTCMap";
import { useKSRTCTracker, computeDistance } from "../hooks/useKSRTCTracker";
import { useDirectionsRoute } from "../hooks/useDirectionsRoute";
import { DEPOT_LIST } from "../data/depots";

// Bounding boxes and coords for High Altitude Ghats
const GHAT_SECTIONS = [
  { id: "wayanad_ghat", name: "Wayanad Lakkidi Ghat Pass", lat: 11.5120, lng: 76.0255, condition: "Thick Fog / Low Visibility", advisory: "Heavy motor vehicles maintain low gear. Speed limit 20 kmph." },
  { id: "munnar_ghat", name: "Munnar Gap Road", lat: 10.0512, lng: 77.0610, condition: "Monsoon Landslide Risk / Light Drizzle", advisory: "Caution recommended during night travel. Watch out for rockfalls." },
  { id: "palakkad_gap", name: "Palakkad Mountain Pass", lat: 10.7510, lng: 76.6520, condition: "High Wind Shear Gusts", advisory: "Hold steering steady. Heavy wind warnings in place for double-decker/sleeper services." }
];

export default function LiveTracker({ activeBus, onSetBusActive }) {
  const { t, lang } = useTranslation();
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

  const isTrackEnabled = activeBus && (activeBus.pnr || activeBus.busId);

  // Fallback route waypoints if activeBus doesn't have them
  const defaultWaypoints = [
    DEPOT_LIST.find(d => d.id === "tvm_central"),
    DEPOT_LIST.find(d => d.id === "kollam"),
    DEPOT_LIST.find(d => d.id === "kottayam"),
    DEPOT_LIST.find(d => d.id === "ernakulam"),
    DEPOT_LIST.find(d => d.id === "thrissur"),
    DEPOT_LIST.find(d => d.id === "kozhikode"),
    DEPOT_LIST.find(d => d.id === "kalpetta")
  ].filter(Boolean);

  const originDepot = activeBus && activeBus.originLat != null && activeBus.originLng != null
    ? {
        id: activeBus.originId || "origin",
        name: activeBus.origin || "Origin",
        nameMl: activeBus.originMl,
        lat: activeBus.originLat,
        lng: activeBus.originLng
      }
    : null;

  const destinationDepot = activeBus && activeBus.destinationLat != null && activeBus.destinationLng != null
    ? {
        id: activeBus.destinationId || "destination",
        name: activeBus.destination || "Destination",
        nameMl: activeBus.destinationMl,
        lat: activeBus.destinationLat,
        lng: activeBus.destinationLng
      }
    : null;

  const { routePolyline: computedRoutePolyline, waypoints: computedRouteWaypoints } = useDirectionsRoute(originDepot, destinationDepot);

  const routeWaypoints = (computedRouteWaypoints && computedRouteWaypoints.length > 0)
    ? computedRouteWaypoints
    : routeFromBackend && routeFromBackend.routeWaypoints && routeFromBackend.routeWaypoints.length > 0
      ? routeFromBackend.routeWaypoints
      : activeBus && activeBus.waypoints && activeBus.waypoints.length > 0
        ? activeBus.waypoints
        : defaultWaypoints;

  const routePoints = (computedRoutePolyline && computedRoutePolyline.length > 0)
    ? computedRoutePolyline
    : routeWaypoints;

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
  } = useKSRTCTracker(routeWaypoints, busSpeedKmph, true);

  if (!isTrackEnabled) {
    return (
      <div style={{ padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, minHeight: "280px" }}>
        <div style={{ maxWidth: "420px", textAlign: "center", padding: "20px", borderRadius: "18px", border: "1px solid var(--border)", backgroundColor: "var(--surface-2)" }}>
          <h2 style={{ margin: 0, fontSize: "18px", color: "var(--text-primary)", fontWeight: 700 }}>Live Tracking Locked</h2>
          <p style={{ marginTop: "10px", fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6 }}>
            Live bus tracking is available only after you book a ticket. Complete your booking and then tap the Track Live Bus button to follow the vehicle.
          </p>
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

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, overflowY: "auto", paddingBottom: "max(32px, env(safe-area-inset-bottom))" }}>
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
            {/* Next Stop inside HUD Panel */}
            <div className="ksrtc-card card-level-1" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 12px" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 500 }}>NEXT STOP</div>
                <div style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: "2px" }}>
                  {lang === "ML" && stopsInfo[currentWaypointIdx] ? stopsInfo[currentWaypointIdx].nameMl : nextStop}
                </div>
              </div>
              <button
                onClick={() => {
                  const currentStop = stopsInfo[currentWaypointIdx];
                  if (currentStop) {
                    toggleBell(currentStop.id, lang === "ML" ? currentStop.nameMl : currentStop.name);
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
                          onClick={() => toggleBell(stop.id, lang === "ML" ? stop.nameMl : stop.name)}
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
                      {lang === "ML" ? stop.nameMl : stop.name}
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
