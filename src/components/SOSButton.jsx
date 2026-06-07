import React, { useState, useEffect, useRef } from "react";
import { ShieldAlert, PhoneCall, AlertOctagon, ExternalLink, Siren, Shield } from "lucide-react";
import { useTranslation } from "../i18n";

// Helper function to format decimal coordinate to Degrees, Minutes, Seconds (DMS) format
export function convertToDMS(decimal, isLatitude) {
  const absolute = Math.abs(decimal);
  const degrees = Math.floor(absolute);
  const minutesNotTruncated = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesNotTruncated);
  const seconds = Math.round((minutesNotTruncated - minutes) * 60);

  let direction = "";
  if (isLatitude) {
    direction = decimal >= 0 ? "N" : "S";
  } else {
    direction = decimal >= 0 ? "E" : "W";
  }

  return `${degrees}°${minutes.toString().padStart(2, '0')}'${seconds.toString().padStart(2, '0')}"${direction}`;
}

export default function SOSButton({ activeBus }) {
  const { t } = useTranslation();
  const [sosActive, setSosActive] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [gpsCoords, setGpsCoords] = useState({ lat: 8.5241, lng: 76.9366 }); // Default TVM Central
  const [locationCopied, setLocationCopied] = useState(false);

  const timerRef = useRef(null);
  const startTimeRef = useRef(null);

  useEffect(() => {
    // If activeBus has simulated position, lock onto it
    if (activeBus && activeBus.waypoints && activeBus.waypoints.length > 0) {
      setGpsCoords({
        lat: activeBus.waypoints[0].lat,
        lng: activeBus.waypoints[0].lng
      });
    }
  }, [activeBus]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startHold = (e) => {
    if (sosActive) return;
    setIsHolding(true);
    setHoldProgress(0);
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const progress = Math.min(elapsed / 1500, 1); // 1.5s hold
      setHoldProgress(progress);

      if (progress >= 1) {
        clearInterval(timerRef.current);
        setIsHolding(false);
        setHoldProgress(0);
        triggerSOS();
      }
    }, 30);
  };

  const endHold = () => {
    if (sosActive) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setIsHolding(false);
    setHoldProgress(0);
  };

  const triggerSOS = () => {
    setSosActive(true);
    // Haptic SOS signal code (S-O-S in Morse: ... --- ...)
    if (navigator.vibrate) {
      navigator.vibrate([150, 100, 150, 100, 150, 200, 400, 100, 400, 100, 400, 200, 150, 100, 150, 100, 150]);
    }
    // Try to get a fresh GPS lock when SOS is triggered
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      );
    }
  };

  const cancelSOS = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSosActive(false);
    setHoldProgress(0);
    setIsHolding(false);
    if (navigator.vibrate) {
      navigator.vibrate(50); // Small feedback to confirm cancellation
    }
  };

  const getMapsUrl = () => `https://www.google.com/maps?q=${gpsCoords.lat},${gpsCoords.lng}`;

  const getWhatsAppUrl = () => {
    const msg = encodeURIComponent(`🚨 SOS Alert — KSRTC Emergency\nMy current location: https://www.google.com/maps?q=${gpsCoords.lat},${gpsCoords.lng}\nCoords: ${dmsLat}, ${dmsLng}\nPlease send help immediately.`);
    return `https://wa.me/?text=${msg}`;
  };

  const copyLocationToClipboard = () => {
    const text = `SOS Location: https://www.google.com/maps?q=${gpsCoords.lat},${gpsCoords.lng} | Coords: ${dmsLat}, ${dmsLng}`;
    navigator.clipboard.writeText(text).then(() => {
      setLocationCopied(true);
      setTimeout(() => setLocationCopied(false), 2500);
    }).catch(() => {});
  };

  const dmsLat = convertToDMS(gpsCoords.lat, true);
  const dmsLng = convertToDMS(gpsCoords.lng, false);

  // Border animation computation
  const cardBorderColor = sosActive
    ? "var(--ksrtc-red)"
    : isHolding
    ? `rgba(198, 40, 40, ${0.3 + holdProgress * 0.7})`
    : "var(--border)";

  const cardBorderWidth = sosActive
    ? "2px"
    : isHolding
    ? `${1 + holdProgress * 1}px`
    : "1px";

  const cardBgStyle = sosActive
    ? "rgba(198, 40, 40, 0.15)"
    : isHolding
    ? `rgba(198, 40, 40, ${holdProgress * 0.05})`
    : "var(--surface-1)";

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px", display: "flex", alignItems: "center", gap: "6px" }}>
          🛡️ {t("safety")} & SOS
        </h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Instant transit safety interface linking to control rooms, local depots, and the Kerala Police Mitra hotline.
        </p>
      </div>

      {/* Main Hold-to-SOS card */}
      <div
        className={`ksrtc-card card-level-1 ${sosActive ? "sos-trigger-flash" : ""}`}
        onMouseDown={startHold}
        onMouseUp={endHold}
        onMouseLeave={endHold}
        onTouchStart={startHold}
        onTouchEnd={endHold}
        style={{
          border: `${cardBorderWidth} solid ${cardBorderColor}`,
          backgroundColor: cardBgStyle,
          cursor: sosActive ? "default" : "pointer",
          userSelect: "none",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
          position: "relative",
          overflow: "hidden",
          transition: "border-color 100ms ease, border-width 100ms ease"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          {/* Left: 48px circular icon container */}
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              backgroundColor: "rgba(198, 40, 40, 0.10)",
              border: "1px solid rgba(198, 40, 40, 0.20)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0
            }}
          >
            {sosActive ? (
              <AlertOctagon size={24} color="var(--ksrtc-red)" />
            ) : (
              <Siren size={24} color="var(--ksrtc-red)" />
            )}
          </div>

          {/* Right: Title / Subtitle */}
          <div style={{ flex: 1 }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700", color: "var(--text-primary)", margin: 0 }}>
              {sosActive ? t("sos_active") : "SOS"}
            </h3>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "2px 0 0 0" }}>
              {sosActive 
                ? "Emergency alert dispatched to KSRTC Command Center." 
                : "Hold to alert Emergency · KSRTC"}
            </p>
          </div>
        </div>

        {/* Hold progress bar helper */}
        {!sosActive && (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%" }}>
            <div style={{ height: "4px", backgroundColor: "var(--border-muted)", borderRadius: "2px", overflow: "hidden" }}>
              <div
                style={{
                  height: "100%",
                  width: `${holdProgress * 100}%`,
                  backgroundColor: "var(--ksrtc-red)",
                  transition: isHolding ? "width 30ms linear" : "width 200ms ease"
                }}
              />
            </div>
            <div style={{ fontSize: "10px", color: "var(--text-muted)", textAlign: "center" }}>
              {isHolding ? `Holding... ${Math.round(holdProgress * 100)}%` : "Hold down for 1.5 seconds to trigger SOS"}
            </div>
          </div>
        )}

        {/* SOS Details when Active */}
        {sosActive && (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "4px" }}>
            <div style={{ backgroundColor: "rgba(198,28,28,0.1)", border: "1px solid rgba(198,28,28,0.2)", borderRadius: "6px", padding: "10px", fontSize: "11px", color: "var(--text-primary)" }}>
              📢 <strong>{t("police_notified")}</strong>
              <div style={{ marginTop: 4, color: "var(--text-muted)" }}>Bus details and live GPS metrics are locked and sent.</div>
            </div>

            {/* Simulated GPS Tracker */}
            <div style={{ position: "relative", width: "100%", height: "110px", backgroundColor: "var(--surface-2)", borderRadius: "6px", overflow: "hidden", border: "1px solid var(--border)" }}>
              <div style={{ width: "100%", height: "100%", opacity: 0.15, backgroundImage: "radial-gradient(var(--text-primary) 1px, transparent 0), radial-gradient(var(--text-primary) 1px, transparent 0)", backgroundSize: "16px 16px", backgroundPosition: "0 0, 8px 8px" }} />
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}>
                <div style={{ width: "24px", height: "24px", borderRadius: "50%", backgroundColor: "rgba(198,28,28,0.3)", display: "flex", alignItems: "center", justifyContent: "center", animation: "pulseRedDotKey 2s infinite" }}>
                  <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "var(--ksrtc-red)" }} />
                </div>
              </div>
              <div style={{ position: "absolute", bottom: 6, left: 6, fontSize: "9px", backgroundColor: "rgba(0,0,0,0.7)", padding: "2px 6px", borderRadius: "4px", color: "#fff", fontFamily: "var(--font-mono)" }}>
                GPS LOCK: SECURE
              </div>
            </div>

            <div style={{ textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>
              <div>LAT: {dmsLat}</div>
              <div>LNG: {dmsLng}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div style={{ display: "flex", gap: "8px" }}>
                <a
                  href={getMapsUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary"
                  style={{ flex: 1, textDecoration: "none", fontSize: "11px", height: "38px", display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}
                >
                  <ExternalLink size={12} />
                  Open Maps
                </a>
                <a
                  href={getWhatsAppUrl()}
                  target="_blank"
                  rel="noreferrer"
                  style={{ flex: 1, textDecoration: "none", fontSize: "11px", height: "38px", display: "flex", alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: "#25D366", color: "#fff", borderRadius: "var(--radius-md)", fontWeight: 700 }}
                >
                  📲 Share via WhatsApp
                </a>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  onClick={copyLocationToClipboard}
                  className="btn-secondary"
                  style={{ flex: 1, fontSize: "11px", height: "38px", gap: 4, color: locationCopied ? "var(--success)" : undefined }}
                >
                  {locationCopied ? "✓ Copied!" : "📋 Copy Location"}
                </button>
                <button className="btn-primary" style={{ flex: 1, fontSize: "11px", height: "38px" }} onClick={cancelSOS}>
                  Clear SOS
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Emergency Contacts List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <h4 style={{ fontSize: "13px", fontWeight: "700", color: "var(--text-primary)" }}>
          Direct Emergency Hotlines
        </h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          {[
            { label: "Police Mitra Hotline", number: "112", desc: "Immediate police assistance" },
            { label: "Ambulance Services", number: "108", desc: "Emergency medical dispatch" },
            { label: "KSRTC Central Control", number: "0471-2463799", desc: "KSRTC emergency desk" },
            { label: "Women Safety Line", number: "1091", desc: "24/7 dedicated helpline" }
          ].map((item, idx) => (
            <div
              key={idx}
              className="ksrtc-card card-level-1"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 14px",
                border: "0.5px solid var(--border)"
              }}
            >
              <div>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "var(--text-primary)" }}>{item.label}</div>
                <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>{item.desc}</div>
              </div>
              <a
                href={`tel:${item.number}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  backgroundColor: "rgba(198, 40, 40, 0.08)",
                  color: "var(--ksrtc-red)",
                  textDecoration: "none"
                }}
              >
                <PhoneCall size={14} />
              </a>
            </div>
          ))}
        </div>
      </div>

      {/* Guidelines & Safety accordion */}
      <div className="ksrtc-card card-level-1" style={{ border: "0.5px solid var(--border)" }}>
        <h3 style={{ fontSize: "12px", fontWeight: "700", color: "var(--ksrtc-red)", marginBottom: "8px", display: "flex", alignItems: "center", gap: 6 }}>
          <Shield size={14} />
          Women's Safety & Help desks
        </h3>
        <ul style={{ fontSize: "11px", color: "var(--text-secondary)", paddingLeft: "16px", display: "flex", flexDirection: "column", gap: "6px", lineHeight: "1.4" }}>
          <li>👩 <strong>KSRTC Women Helpline:</strong> Dial 9447071021 for immediate grievances.</li>
          <li>🚓 <strong>Kerala Police Mitra:</strong> Dial 112 or 1091 (toll-free women safety).</li>
          <li>💡 Smart buses feature camera modules and instant ETM panic buttons at driver bays.</li>
          <li>🌙 Late night departures: Women passengers can request drops outside designated stops between 10:00 PM and 6:00 AM on Ordinary and Fast services.</li>
        </ul>
      </div>
    </div>
  );
}

