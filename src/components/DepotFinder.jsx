import React, { useState, useEffect } from "react";
import { Phone, Clock, Navigation } from "lucide-react";
import { useTranslation } from "../i18n";
import KSRTCMap, { DEFAULT_CENTER } from "./KSRTCMap";
import { DEPOT_LIST } from "../data/depots";
import { computeDistance } from "../hooks/useKSRTCTracker";
import LocationSelector from "./LocationSelector";

export default function DepotFinder() {
  const { t } = useTranslation();
  const { lang } = useTranslation();
  const localizedName = (item) => {
    if (!item) return "";
    if (lang === "ML") return item.nameMl || item.name;
    if (lang === "HI") return item.nameHi || item.name;
    if (lang === "TA") return item.nameTa || item.name;
    if (lang === "BN") return item.nameBn || item.name;
    return item.name;
  };
  const [userLocation, setUserLocation] = useState(null);
  const [nearestDepots, setNearestDepots] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleLocationSuccess = (pos) => {
      const uCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setUserLocation(uCoords);
      calculateNearest(uCoords);
    };

    const handleLocationError = () => {
      handleUseIP();
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(handleLocationSuccess, handleLocationError);
    } else {
      handleLocationError();
    }
  }, []);

  const handleSelectLocation = async (coords, label) => {
    if (!coords) {
      setLocationStatus('detecting');
      return;
    }
    setUserLocation(coords);
    calculateNearest(coords);
    setLocationStatus('ready');
  };

  const handleRetryGeo = () => {
    setLocationStatus('detecting');
    if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => {
      const uCoords = { lat: p.coords.latitude, lng: p.coords.longitude };
      setUserLocation(uCoords);
      calculateNearest(uCoords);
      setLocationStatus('ready');
    }, () => setLocationStatus('denied'));
  };

  const handleUseIP = async () => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      const data = await res.json();
      if (data.latitude && data.longitude) {
        const coords = { lat: data.latitude, lng: data.longitude };
        setUserLocation(coords);
        calculateNearest(coords);
        setLocationStatus('ready');
      } else {
        throw new Error("No IP coords");
      }
    } catch (e) {
      console.warn('IP lookup failed', e);
      setUserLocation(null);
      setNearestDepots([]);
      setLoading(false);
      setLocationStatus('denied');
    }
  };

  const calculateNearest = (uCoords) => {
    setLoading(true);
    
    // Map distance to all depots
    const mapped = DEPOT_LIST.map((depot) => {
      const dMeters = computeDistance(uCoords, depot);
      return {
        ...depot,
        distanceKm: parseFloat((dMeters / 1000).toFixed(1)),
        hours: "24 Hours Operational",
        phone: depot.phone || "0484-2372033"
      };
    });

    // Rank nearest depots
    const sorted = mapped.sort((a, b) => a.distanceKm - b.distanceKm);
    
    setNearestDepots(sorted.slice(0, 3));
    setLoading(false);
  };

  const getNativeMapsUrl = (lat, lng) => {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=transit`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>📍 {t("find_depot")}</h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          {t("find_depot_description")}
        </p>
      </div>

      {/* Map View */}
      <KSRTCMap
        height="220px"
        center={userLocation || DEFAULT_CENTER}
        zoom={11}
        depots={DEPOT_LIST}
        highlightedDepotIds={nearestDepots.map(d => d.id)}
      />
      {(!userLocation || locationStatus === 'denied') && (
        <LocationSelector onSelect={handleSelectLocation} onRetryGeolocation={handleRetryGeo} onUseIP={handleUseIP} />
      )}

      {/* Ranked Depots list */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <h3 style={{ fontSize: "13px", fontWeight: "700", color: "var(--ksrtc-red)", borderBottom: "1px solid var(--border)", paddingBottom: "6px", marginBottom: "6px" }}>
          {t("nearest_depot_hubs")}
        </h3>

        {loading ? (
          <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px" }}>{t("locating_nearest_depots")}</div>
        ) : nearestDepots.length === 0 ? (
          <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px" }}>{t("no_depots_within_range")}</div>
        ) : (
          nearestDepots.map((depot, idx) => (
            <div key={depot.id} className="ksrtc-card card-level-1" style={{ display: "flex", flexDirection: "column", gap: "10px", border: "1px solid var(--border)", padding: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <span style={{ fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)" }}>
                    #{idx + 1} {depot.name}
                  </span>
                    <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                      {/** Show English followed by localized in brackets for supported langs */}
                      {depot.name}{lang !== "EN" && (
                        <span style={{ fontSize: "10px", color: "var(--text-muted)" }}> ({lang === "ML" ? (depot.nameMl || depot.name) : lang === "HI" ? (depot.nameHi || depot.name) : lang === "TA" ? (depot.nameTa || depot.name) : lang === "BN" ? (depot.nameBn || depot.name) : depot.name})</span>
                      )} ({depot.zone} Zone)
                    </div>
                </div>
                <span className="font-mono" style={{ fontSize: "12px", color: "var(--ksrtc-red)", fontWeight: "bold" }}>
                  {depot.distanceKm} km
                </span>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px", color: "var(--text-secondary)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Phone size={12} color="var(--ksrtc-red)" />
                  <span>Phone: {depot.phone}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Clock size={12} color="var(--ksrtc-red)" />
                  <span>Hours: {depot.hours}</span>
                </div>
              </div>

              <a
                href={getNativeMapsUrl(depot.lat, depot.lng)}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{
                  width: "100%",
                  height: "36px",
                  fontSize: "12px",
                  textDecoration: "none",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px"
                }}
              >
                <Navigation size={12} />
                {t("directions")} ({t("transit")})
              </a>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
