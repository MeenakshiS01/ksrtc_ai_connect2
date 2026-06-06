import React, { useState, useEffect } from "react";
import { Lock, Trash2, ShieldAlert, Download } from "lucide-react";
import { useTranslation } from "../i18n";
import KSRTCMap from "./KSRTCMap";
import { DEPOT_LIST } from "../data/depots";

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [pin, setPin] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [authError, setAuthError] = useState(false);

  // Metrics states
  const [manifestList, setManifestList] = useState([]);
  const [lostList, setLostList] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [activeTab, setActiveTab] = useState("manifest"); // manifest -> lost -> feedback -> map

  const [manifestSearch, setManifestSearch] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  // Active simulated buses coordinates for the statewide mapping
  const [simulatedBuses, setSimulatedBuses] = useState([]);

  useEffect(() => {
    // If authenticated, load local storage registries
    if (authenticated) {
      loadData();
      generateSimulatedBuses();
    }
  }, [authenticated]);

  const loadData = () => {
    setManifestList(JSON.parse(localStorage.getItem("ksrtc_manifest") || "[]"));
    setLostList(JSON.parse(localStorage.getItem("ksrtc_registry_lost") || "[]"));
    setFeedbackList(JSON.parse(localStorage.getItem("ksrtc_feedbackLog") || "[]"));
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (pin === "ksrtc2025") {
      setAuthenticated(true);
      setAuthError(false);
    } else {
      setAuthError(true);
      if (navigator.vibrate) {
        navigator.vibrate([100, 100, 100]); // alert vibration
      }
    }
  };

  // Generate 5 random statewide active buses on major routes
  const generateSimulatedBuses = () => {
    const routeNames = [
      "TVM Central → Ernakulam",
      "Kozhikode → Bengaluru",
      "Munnar → Thrissur",
      "Kannur → Alappuzha",
      "Palakkad → Coimbatore"
    ];

    const types = [
      { name: "Swift Hybrid AC Seater-cum-Sleeper", color: "Swift", colorHex: "#C62828" },
      { name: "Gajaraj Multi-Axle Volvo AC Sleeper", color: "Garuda", colorHex: "#C62828" },
      { name: "Ordinary (3+2)", color: "Ordinary", colorHex: "var(--border)" },
      { name: "Fast Passenger (2+3)", color: "Ordinary", colorHex: "var(--border)" },
      { name: "Garuda AC Seater", color: "Garuda", colorHex: "#C62828" }
    ];

    const buses = Array.from({ length: 5 }, (_, idx) => {
      // Pick random depots near routes
      const startDepot = DEPOT_LIST[idx * 15 % DEPOT_LIST.length];
      const endDepot = DEPOT_LIST[(idx * 15 + 10) % DEPOT_LIST.length];

      return {
        id: `sim-bus-${idx}`,
        busNo: `KL-15-SWIFT-${1000 + idx}`,
        route: routeNames[idx],
        speed: 55 + (idx * 5) % 25,
        seatsOccupied: 15 + (idx * 6) % 20,
        nextDepot: endDepot.name,
        lat: startDepot.lat + (endDepot.lat - startDepot.lat) * 0.4,
        lng: startDepot.lng + (endDepot.lng - startDepot.lng) * 0.4,
        type: types[idx].name,
        colorClass: types[idx].color,
        colorHex: types[idx].colorHex
      };
    });

    setSimulatedBuses(buses);
  };

  // CSV Export utility
  const exportToCSV = (headers, rows, filename) => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportManifest = () => {
    const headers = ["PNR", "Route", "Bus Class", "Seat Details", "Passenger Name", "Fare Amount", "Booking Time"];
    const rows = manifestList.map(m => [m.pnr, m.route, m.bus, m.seats, m.passenger, m.fare, m.timestamp]);
    exportToCSV(headers, rows, "ksrtc_passenger_manifest.csv");
  };

  const exportLostAndFound = () => {
    const headers = ["Claim ID", "Item Title", "Bus No", "Date Misplaced", "Report Status", "Contact Phone"];
    const rows = lostList.map(l => [l.id, l.title, l.busNo, l.dateLost, l.status, l.contact]);
    exportToCSV(headers, rows, "ksrtc_lost_found_registry.csv");
  };

  const exportFeedback = () => {
    const headers = ["Bus No", "Avg Rating", "Comments", "Timestamp"];
    const rows = feedbackList.map(f => [f.busNo, f.avgRating, f.comment, f.timestamp]);
    exportToCSV(headers, rows, "ksrtc_feedback_logs.csv");
  };

  const handleClearAllManifests = () => {
    localStorage.removeItem("ksrtc_manifest");
    setManifestList([]);
    setConfirmClear(false);
  };

  const handleResolveClaim = (id) => {
    const updated = lostList.map(item => item.id === id ? { ...item, status: "Resolved ✓" } : item);
    setLostList(updated);
    localStorage.setItem("ksrtc_registry_lost", JSON.stringify(updated));
    localStorage.setItem("ksrtc_lostItems", JSON.stringify(updated));
  };

  // Filter manifestations
  const filteredManifest = manifestList.filter(m =>
    m.passenger.toLowerCase().includes(manifestSearch.toLowerCase()) ||
    m.pnr.toLowerCase().includes(manifestSearch.toLowerCase())
  );

  // Compute live metrics values
  const totalBookings = manifestList.length;
  const co2Saved = manifestList.reduce((acc, curr) => acc + 12, 0);
  const avgFeedback = feedbackList.length > 0 
    ? (feedbackList.reduce((acc, curr) => acc + curr.avgRating, 0) / feedbackList.length).toFixed(1)
    : "4.8";
  const openClaims = lostList.filter(l => l.status === "Submitted").length;

  if (!authenticated) {
    return (
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", justifyContent: "center", alignItems: "center" }}>
        <div className="ksrtc-card card-level-1" style={{ width: "100%", maxWidth: "320px", border: "1px solid var(--border)", padding: "20px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <div className="pulse-red-dot" style={{ borderRadius: "50%", padding: 4, display: "inline-block" }}>
              <Lock size={32} color="var(--ksrtc-red)" />
            </div>
            <h2 style={{ fontSize: "14px", fontWeight: "700" }}>{t("admin_login")}</h2>
          </div>

          {authError && (
            <div style={{ display: "flex", alignItems: "center", gap: 6, backgroundColor: "rgba(198,28,28,0.1)", border: "1px solid rgba(198,28,28,0.2)", padding: "8px", borderRadius: "6px", fontSize: "11px", color: "var(--text-primary)" }}>
              <ShieldAlert size={14} color="var(--ksrtc-red)" />
              <span>{t("invalid_pin")}</span>
            </div>
          )}

          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>{t("enter_pin")}</label>
              <input
                type="password"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                maxLength={9}
                style={{ width: "100%", fontSize: "18px", textAlign: "center", letterSpacing: "0.2em" }}
              />
            </div>

            <button type="submit" className="btn-primary">
              {t("submit")}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>🖥 {t("admin_desk")}</h2>
        <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>KSRTC Transit Control Panel — Operational Status Live</span>
      </div>

      {/* Metrics strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
        <div className="ksrtc-card card-level-1" style={{ padding: "10px", border: "1px solid var(--border)" }}>
          <span style={{ fontSize: "9px", color: "var(--text-muted)", display: "block" }}>{t("total_bookings")}</span>
          <span className="font-mono" style={{ fontSize: "18px", fontWeight: "bold", color: "var(--text-primary)" }}>{totalBookings}</span>
        </div>
        <div className="ksrtc-card card-level-1" style={{ padding: "10px", border: "1px solid var(--border)" }}>
          <span style={{ fontSize: "9px", color: "var(--text-muted)", display: "block" }}>{t("co2_saved")}</span>
          <span className="font-mono" style={{ fontSize: "18px", fontWeight: "bold", color: "var(--success)" }}>{co2Saved} kg</span>
        </div>
        <div className="ksrtc-card card-level-1" style={{ padding: "10px", border: "1px solid var(--border)" }}>
          <span style={{ fontSize: "9px", color: "var(--text-muted)", display: "block" }}>{t("rating")}</span>
          <span className="font-mono" style={{ fontSize: "18px", fontWeight: "bold", color: "var(--text-primary)" }}>{avgFeedback} ★</span>
        </div>
        <div className="ksrtc-card card-level-1" style={{ padding: "10px", border: "1px solid var(--border)" }}>
          <span style={{ fontSize: "9px", color: "var(--text-muted)", display: "block" }}>{t("open_lost")}</span>
          <span className="font-mono" style={{ fontSize: "18px", fontWeight: "bold", color: "var(--warning)" }}>{openClaims}</span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid var(--border)" }}>
        {["manifest", "lost", "feedback", "map"].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              flex: 1,
              padding: "10px 4px",
              background: "none",
              border: "none",
              borderBottom: activeTab === tab ? "2px solid var(--ksrtc-red)" : "none",
              color: activeTab === tab ? "var(--ksrtc-red)" : "var(--text-muted)",
              fontWeight: "bold",
              fontSize: "11px",
              cursor: "pointer",
              transition: "all 120ms ease"
            }}
          >
            {tab.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Tab contents */}
      {activeTab === "manifest" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", gap: "6px" }}>
            <input
              type="text"
              placeholder="Search manifest by name/PNR..."
              value={manifestSearch}
              onChange={(e) => setManifestSearch(e.target.value)}
              style={{ flex: 1 }}
            />
            <button className="btn-secondary" style={{ width: "44px", height: "52px", padding: 0 }} onClick={exportManifest}>
              <Download size={16} />
            </button>
            <button className="btn-primary" style={{ width: "44px", height: "52px", padding: 0 }} onClick={() => setConfirmClear(true)}>
              <Trash2 size={16} />
            </button>
          </div>

          <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: "6px" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11px", textAlign: "left" }}>
              <thead>
                <tr style={{ backgroundColor: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "8px", color: "var(--text-primary)" }}>PNR</th>
                  <th style={{ padding: "8px", color: "var(--text-primary)" }}>Passenger</th>
                  <th style={{ padding: "8px", color: "var(--text-primary)" }}>Bus</th>
                  <th style={{ padding: "8px", color: "var(--text-primary)" }}>Fare</th>
                </tr>
              </thead>
              <tbody>
                {filteredManifest.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: "center", padding: "16px", color: "var(--text-muted)" }}>No manifest found.</td>
                  </tr>
                ) : (
                  filteredManifest.map((m) => (
                    <tr key={m.pnr} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "8px", fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>{m.pnr}</td>
                      <td style={{ padding: "8px", color: "var(--text-secondary)" }}>{m.passenger}</td>
                      <td style={{ padding: "8px", color: "var(--text-secondary)" }}>{m.bus}</td>
                      <td style={{ padding: "8px", color: "var(--text-primary)" }} className="font-mono">₹{m.fare}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "lost" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <button className="btn-secondary" style={{ width: "100%", height: "44px", gap: "6px" }} onClick={exportLostAndFound}>
            <Download size={14} /> Export Claims List
          </button>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {lostList.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px" }}>No baggage claims registered.</div>
            ) : (
              lostList.map((item) => (
                <div key={item.id} className="ksrtc-card card-level-1" style={{ display: "flex", gap: "12px", alignItems: "center", border: "1px solid var(--border)", padding: "12px" }}>
                  <img
                    src={item.photoUrl}
                    alt="Claim item reference"
                    style={{ width: "40px", height: "40px", objectFit: "cover", borderRadius: "4px", border: "1px solid var(--border)" }}
                  />
                  <div style={{ flex: 1, fontSize: "11px" }}>
                    <div style={{ fontWeight: "bold", color: "var(--text-primary)" }}>{item.title}</div>
                    <div style={{ color: "var(--text-muted)" }}>Bus: {item.busNo} | Claim ID: {item.id}</div>
                  </div>
                  {item.status === "Submitted" ? (
                    <button className="btn-primary" style={{ padding: "0 12px", height: "30px", fontSize: "10px", width: "auto" }} onClick={() => handleResolveClaim(item.id)}>
                      Resolve
                    </button>
                  ) : (
                    <span style={{ fontSize: "10px", color: "var(--success)", fontWeight: "bold" }}>Resolved ✓</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "feedback" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <button className="btn-secondary" style={{ width: "100%", height: "44px", gap: "6px" }} onClick={exportFeedback}>
            <Download size={14} /> Export Feedback Logs
          </button>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {feedbackList.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px" }}>No feedback submitted yet.</div>
            ) : (
              feedbackList.map((item, idx) => (
                <div key={idx} className="ksrtc-card card-level-1" style={{ fontSize: "11px", display: "flex", flexDirection: "column", gap: 4, border: "1px solid var(--border)", padding: "12px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <strong style={{ color: "var(--text-primary)" }}>Bus: {item.busNo}</strong>
                    <span style={{ color: "var(--ksrtc-red)", fontWeight: "bold" }}>{item.avgRating} ★</span>
                  </div>
                  <p style={{ color: "var(--text-secondary)" }}>"{item.comment}"</p>
                  <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>Log Time: {item.timestamp}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "map" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Statewide Map of active simulated KSRTC services. Color: Red (Swift/Garuda), Gray (Ordinary).</span>
          
          <div>
            <KSRTCMap
              height="280px"
              center={{ lat: 10.2, lng: 76.4 }}
              zoom={8}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "4px" }}>
            {simulatedBuses.map((bus) => (
              <div key={bus.id} className="ksrtc-card card-level-1" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--border)", borderLeft: `3px solid ${bus.colorHex}`, padding: "12px" }}>
                <div>
                  <span style={{ fontSize: "12px", fontWeight: "bold", color: "var(--text-primary)" }}>{bus.busNo}</span>
                  <div style={{ fontSize: "10px", color: "var(--text-muted)" }}>{bus.route}</div>
                </div>
                <div style={{ textAlign: "right", fontSize: "11px", color: "var(--text-secondary)" }}>
                  <div>{bus.speed} kmph | {bus.seatsOccupied} seats</div>
                  <span style={{ fontSize: "9px", color: "var(--text-muted)" }}>Next Stop: {bus.nextDepot}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmClear && (
        <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: "rgba(0,0,0,0.8)", zIndex: 110, display: "flex", justifyContent: "center", alignItems: "center", padding: 16 }}>
          <div className="ksrtc-card card-level-2" style={{ maxWidth: "300px", padding: 20, border: "2px solid var(--ksrtc-red)", backgroundColor: "var(--surface-1)" }}>
            <h3 style={{ fontSize: "14px", marginBottom: "8px", fontWeight: "700", color: "var(--text-primary)" }}>Confirm Manifest Reset?</h3>
            <p style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: 12 }}>
              Are you sure you want to clear all passengers from the live manifest? This action cannot be undone.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn-secondary" style={{ flex: 1, height: "40px" }} onClick={() => setConfirmClear(false)}>Cancel</button>
              <button className="btn-primary" style={{ flex: 1, height: "40px" }} onClick={handleClearAllManifests}>Clear All</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
