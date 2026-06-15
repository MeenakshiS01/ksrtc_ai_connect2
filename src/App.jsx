import React, { useState, useEffect } from "react";
import { Home, Ticket, Navigation, Utensils, MoreHorizontal, Bell, ShieldAlert, Award, Volume2, Globe, Sun, Moon, MapPin, Bot, Car, GraduationCap, Package, QrCode, FileText } from "lucide-react";
import { I18nProvider, useTranslation } from "./i18n";
import { DEPOT_LIST } from "./data/depots";

// Haversine distance in km between two {lat, lng} points
function geoDistKm(p1, p2) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (p2.lat - p1.lat) * rad;
  const dLng = (p2.lng - p1.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(p1.lat * rad) * Math.cos(p2.lat * rad) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Component imports
import JourneyPlanner from "./components/JourneyPlanner";
import ErrorBoundary from "./components/ErrorBoundary";
import LiveTracker from "./components/LiveTracker";
import FoodStopMap from "./components/FoodStopMap";
import DepotFinder from "./components/DepotFinder";
import SOSButton from "./components/SOSButton";
import StudentConcession from "./components/StudentConcession";
import LostFound from "./components/LostFound";
import QRScanner from "./components/QRScanner";
import KuttanAI from "./components/KuttanAI";
import AdminDashboard from "./components/AdminDashboard";
import ParkingReservation from "./components/ParkingReservation";
import JourneyFeedback from "./components/JourneyFeedback";

function AppContent() {
  const { t, lang, changeLanguage } = useTranslation();
  const [activeTab, setActiveTab] = useState("home");
  const [currentTime, setCurrentTime] = useState("");
  const [activeBus, setActiveBus] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(true);
  const [showNotificationDrawer, setShowNotificationDrawer] = useState(false);
  const [activeMorePanel, setActiveMorePanel] = useState("menu"); // menu -> concession / depot / lost / scanner / ai / policy
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("ksrtc_theme") || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  });
  const [manualTheme, setManualTheme] = useState(() => !!localStorage.getItem("ksrtc_theme"));
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackTicket, setFeedbackTicket] = useState(null);

  // Real GPS-derived location label shown in header
  const [userLocationName, setUserLocationName] = useState("KERALA");

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        let nearest = null;
        let minDist = Infinity;
        DEPOT_LIST.forEach((depot) => {
          const d = geoDistKm(coords, depot);
          if (d < minDist) { minDist = d; nearest = depot; }
        });
        if (nearest) {
          // Show first word of depot name in uppercase (e.g. "ERNAKULAM")
          setUserLocationName(nearest.name.split(" ")[0].toUpperCase());
        }
      },
      () => {
        // Permission denied — keep default "KERALA"
      },
      { timeout: 8000, enableHighAccuracy: false }
    );
  }, []);

  // Base system notifications (always present)
  const BASE_NOTIFICATIONS = [
    { id: 1, icon: "⚠️", title: "Ghat Section Advisory", body: "Thick fog warning at Wayanad Lakkidi Ghat pass. Speed restricted to 20 kmph.", time: "2m ago" },
    { id: 2, icon: "✨", title: "SWIFT Gajaraj Premium", body: "Newly commissioned multi-axle Volvo sleepers added on Bengaluru routes. 10% round-trip discount active.", time: "15m ago" },
    { id: 3, icon: "🚌", title: "Route 220 Delayed", body: "Ernakulam–Thrissur Fast service delayed by ~20 min due to traffic at Chalakudy.", time: "32m ago" },
    { id: 4, icon: "🌧️", title: "Rain Advisory", body: "Heavy rainfall expected along Kozhikode–Wayanad corridor. Allow extra travel time.", time: "1h ago" }
  ];

  // Dynamic notifications: lost/found reports are prepended, base notifications follow
  const [notifications, setNotifications] = useState(() => {
    const dynamic = JSON.parse(localStorage.getItem("ksrtc_notifications") || "[]");
    return [...dynamic, ...BASE_NOTIFICATIONS];
  });

  const [readNotifications, setReadNotifications] = useState(() => {
    return JSON.parse(localStorage.getItem("ksrtc_read_notifs") || "[]");
  });

  // Real-time notification listener: LostFound component fires this custom event
  useEffect(() => {
    const handleNewNotif = (e) => {
      setNotifications((prev) => [e.detail, ...prev]);
      // Auto-open the notification drawer for a moment so user sees the alert
      setShowNotificationDrawer(true);
    };
    window.addEventListener("ksrtc:new_notification", handleNewNotif);
    return () => window.removeEventListener("ksrtc:new_notification", handleNewNotif);
  }, []);

  useEffect(() => {
    if (manualTheme) return;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e) => {
      setTheme(e.matches ? "dark" : "light");
    };
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
    } else {
      mediaQuery.addListener(handleChange);
    }
    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleChange);
      } else {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, [manualTheme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setManualTheme(true);
    localStorage.setItem("ksrtc_theme", next);
    // Dispatch a storage event so KSRTCMap syncs theme within the same tab
    // (native 'storage' event only fires in other tabs/windows)
    window.dispatchEvent(new StorageEvent("storage", { key: "ksrtc_theme", newValue: next }));
  };

  // NOTE: The duplicate media query listener above (without manualTheme guard)
  // has been removed — it was overwriting manual dark/light mode toggle choices.

  // Tickets state
  const [myTickets, setMyTickets] = useState([]);

  // Initialize and load persistent data
  useEffect(() => {
    // Inject window.storage interface
    window.storage = window.localStorage;

    const loadTickets = async () => {
      try {
        const response = await fetch("/api/bookings");
        if (response.ok) {
          const tickets = await response.json();
          if (Array.isArray(tickets) && tickets.length > 0) {
            setMyTickets(tickets);
            setActiveBus(tickets[0]);
            return;
          }
        }
      } catch (error) {
        console.warn("Booking backend load failed", error);
      }

      const tickets = JSON.parse(localStorage.getItem("ksrtc_bookings") || "[]");
      setMyTickets(tickets);
      if (tickets.length > 0) {
        setActiveBus(tickets[0]);
      }
    };

    loadTickets();
  }, []);

  // Sync URL hash routing for `/admin` gate
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === "#/admin" || hash === "#admin") {
        setActiveTab("admin");
      }
    };
    window.addEventListener("hashchange", handleHashChange);
    handleHashChange();
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Live IST Clock update ticker
  useEffect(() => {
    const updateTime = () => {
      const options = {
        timeZone: "Asia/Kolkata",
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      };
      const formatter = new Intl.DateTimeFormat([], options);
      setCurrentTime(formatter.format(new Date()) + " IST");
    };
    updateTime();
    const intervalId = setInterval(updateTime, 1000);
    return () => clearInterval(intervalId);
  }, []);

  const handleBookTicket = (ticket) => {
    setMyTickets((prev) => [ticket, ...prev]);
    setActiveBus(ticket);
    setActiveTab("tickets");

    // Show feedback prompt for previous ticket if any exists and hasn't been rated
    const ratedPNRs = JSON.parse(localStorage.getItem("ksrtc_rated_pnrs") || "[]");
    const existingTickets = JSON.parse(localStorage.getItem("ksrtc_bookings") || "[]");
    if (existingTickets.length > 0) {
      const unrated = existingTickets.find(t => !ratedPNRs.includes(t.pnr));
      if (unrated) {
        setTimeout(() => {
          setFeedbackTicket(unrated);
          setShowFeedback(true);
        }, 2500);
      }
    }

    (async () => {
      try {
        const response = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ticket)
        });
        if (!response.ok) {
          throw new Error("Booking save failed");
        }
      } catch (error) {
        console.warn("Booking backend save failed", error);
      }
    })();
  };

  const handleSetTrackBus = (bus) => {
    setActiveBus(bus);
    setActiveTab("track");
  };

  return (
    <div className={`phone-container ${theme}`}>
      {/* Top Header Section — Mobile-responsive */}
      <header style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        padding: "8px 12px",
        gap: "4px",
        zIndex: 20,
        borderBottom: theme === 'dark' ? '0.5px solid var(--carbon-600)' : '0.5px solid var(--white-300)',
        backgroundColor: theme === 'dark' ? 'rgba(13,13,13,0.85)' : 'rgba(255,255,255,0.90)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        paddingTop: "max(8px, env(safe-area-inset-top))"
      }}>

        {/* Top Row: Logo & Actions */}
        <div style={{ position: "relative", display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", paddingTop: "4px" }}>
          {/* Left: KSRTC Logo and Title */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", flexShrink: 0 }} onClick={() => { setActiveTab("home"); window.location.hash = ""; }}>
            <svg width="22" height="22" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill={theme === "dark" ? "none" : "#C62828"} stroke={theme === "dark" ? "#FFFFFF" : "#C62828"} strokeWidth="8" />
              <path d="M68,52 C71,48 75,50 79,53 C81,54 82,59 81,63 C79,68 75,70 71,67 C69,65 68,59 68,52 Z M45,60 C41,64 34,64 30,56 C28,52 26,40 34,32 C42,24 54,28 58,36 C60,40 62,48 58,54 C54,60 50,58 45,60 Z M26,44 C22,44 18,48 18,52 C18,58 22,60 23,58 C25,56 26,45 26,44 Z" fill={theme === "dark" ? "#FFFFFF" : "#FFFFFF"} />
            </svg>
            <div>
              <h1 style={{ fontSize: "13px", fontWeight: "900", letterSpacing: "0.05em", color: "var(--ksrtc-red)", display: "flex", alignItems: "center", gap: 4, margin: 0, lineHeight: 1.2 }}>
                KSRTC
              </h1>
              <span style={{ fontSize: "7px", color: "var(--text-muted)", display: "block", lineHeight: 1 }}>CONNECT super-app</span>
            </div>
          </div>

          {/* Right: Language selector, theme toggle, notifications */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
            <div style={{
              display: "flex",
              backgroundColor: theme === "dark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)",
              padding: "2px",
              borderRadius: "16px",
              border: "1px solid var(--border)"
            }}>
              {["ML", "EN", "TA", "HI", "BN"].map((l) => (
                <button
                  key={l}
                  onClick={() => changeLanguage(l)}
                  style={{
                    border: "none",
                    background: lang === l ? "var(--ksrtc-red)" : "none",
                    fontSize: "8.5px",
                    fontWeight: "900",
                    padding: "4px 6px",
                    borderRadius: "12px",
                    cursor: "pointer",
                    color: lang === l ? "#FFFFFF" : "var(--text-secondary)",
                    lineHeight: 1
                  }}
                >
                  {l}
                </button>
              ))}
            </div>

            <button
              onClick={toggleTheme}
              type="button"
              aria-label="Toggle light or dark mode"
              style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: "4px", borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              onClick={() => {
                setShowNotificationDrawer(!showNotificationDrawer);
              }}
              style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", padding: "6px", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
            >
              <Bell size={18} color={notifications.filter(n => !readNotifications.includes(n.id)).length > 0 ? "var(--ksrtc-red)" : "var(--text-secondary)"} />
              {notifications.filter(n => !readNotifications.includes(n.id)).length > 0 && (
                <span style={{ position: "absolute", top: -4, right: -4, minWidth: 14, height: 14, backgroundColor: "var(--ksrtc-red)", borderRadius: "7px", fontSize: "8px", fontWeight: "bold", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}>
                  {notifications.filter(n => !readNotifications.includes(n.id)).length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Location & IST Clock Row — single clock, real GPS location */}
        <div className="font-mono" style={{
          fontSize: "10px",
          color: "var(--text-secondary)",
          textAlign: "center",
          width: "100%",
          paddingTop: "2px",
          borderTop: theme === 'dark' ? '0.5px solid rgba(255,255,255,0.05)' : '0.5px solid rgba(0,0,0,0.05)'
        }}>
          <span className="header-clock-location" style={{ display: "inline" }}>
            {activeBus && activeBus.origin
              ? activeBus.origin.substring(0, 10).toUpperCase()
              : userLocationName} ·{" "}
          </span>
          {currentTime}
        </div>
      </header>

      {/* Main App Content Viewport (Scrollable body) */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", zIndex: 10, position: "relative" }}>
        
        {/* Route views based on activeTab */}
        {activeTab === "home" && (
          <JourneyPlanner
            onBookTicket={handleBookTicket}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            setLiveTrackingBus={handleSetTrackBus}
            theme={theme}
          />
        )}

        {activeTab === "tickets" && (
          <div style={{ padding: "16px", overflowY: "auto", flex: 1 }}>
            <h2 style={{ fontSize: "1.1rem", marginBottom: "12px" }}>🎫 {t("my_tickets")}</h2>
            
            {myTickets.length === 0 ? (
              <div style={{ textAlign: "center", color: "var(--muted)", padding: "40px 20px" }}>
                <Ticket size={40} style={{ marginBottom: "12px", opacity: 0.3 }} />
                  <p>{t("no_booked_tickets")}</p>
                  <button className="btn-primary" style={{ margin: "14px auto 0 auto", fontSize: "12px" }} onClick={() => setActiveTab("home") }>
                    {t("find_book_bus")}
                </button>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                {myTickets.map((ticket, idx) => (
                  <div key={ticket.pnr} className="ksrtc-card" style={{ border: "1.5px solid var(--kasavu-gold)", padding: "14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px dashed var(--card-border)", paddingBottom: "6px", marginBottom: "8px", fontSize: "12px" }}>
                      <span style={{ fontWeight: "bold", color: "var(--kasavu-gold)" }}>PNR: {ticket.pnr}</span>
                      <span className="font-mono" style={{ color: "var(--muted)" }}>{ticket.date}</span>
                    </div>

                    <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3, fontSize: "12px", color: "var(--text-secondary)" }}>
                        <div><strong>Route:</strong> {ticket.origin} → {ticket.destination}</div>
                        <div><strong>Class:</strong> {ticket.busName}</div>
                        <div><strong>Passenger:</strong> {ticket.passenger} ({ticket.age})</div>
                        {ticket.phone && <div><strong>Passenger No.:</strong> {ticket.phone}</div>}
                        <div><strong>Seat(s):</strong> {ticket.seats}</div>
                        <div style={{ color: "var(--kasavu-gold)", fontWeight: "bold" }}>Amount Paid: ₹{ticket.fare}</div>
                      </div>
                      <div style={{ minWidth: "80px", display: "flex", justifyContent: "center", alignItems: "center", flexShrink: 0 }}>
                        <img src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`PNR:${ticket.pnr}\nPassenger:${ticket.passenger}\nRoute:${ticket.origin}→${ticket.destination}\nDate:${ticket.date} ${ticket.time}\nFare:₹${ticket.fare}`)}`} alt={`Ticket QR ${ticket.pnr}`} style={{ width: "80px", height: "80px", objectFit: "cover", borderRadius: "10px", border: "1px solid var(--border)" }} />
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "6px", marginTop: "10px", flexWrap: "wrap" }}>
                      <button className="btn-gold" style={{ flex: "1 1 calc(50% - 6px)", minWidth: "100px", padding: "5px", fontSize: "10px", height: "36px" }} onClick={() => {
                        setActiveBus(ticket);
                        setActiveTab("track");
                      }}>
                        {t("track_live_bus")}
                      </button>
                      <button className="btn-primary" style={{ flex: "1 1 calc(50% - 6px)", minWidth: "100px", padding: "5px", fontSize: "10px", height: "36px" }} onClick={() => {
                        const shareText = `🎟️ KSRTC Digital Ticket Pass\nPNR: ${ticket.pnr}\nPassenger: ${ticket.passenger}\nSeats: ${ticket.seats}\nRoute: ${ticket.origin} → ${ticket.destination}\nDate: ${ticket.date} ${ticket.time}\n🌱 Eco-Impact: +${ticket.co2Saved || (120 * 0.12).toFixed(1)}kg CO₂ Saved!`;
                        if (navigator.share) {
                          navigator.share({
                            title: `KSRTC Ticket PNR ${ticket.pnr}`,
                            text: shareText,
                            url: window.location.href
                          }).catch(() => {
                            navigator.clipboard.writeText(shareText)
                              .then(() => alert(`🎟️ Ticket PNR ${ticket.pnr} copied to clipboard!`))
                              .catch(() => alert(`PNR: ${ticket.pnr}`));
                          });
                        } else {
                          navigator.clipboard.writeText(shareText)
                            .then(() => alert(`🎟️ Ticket PNR ${ticket.pnr} copied to clipboard!`))
                            .catch(() => alert(`PNR: ${ticket.pnr}`));
                        }
                      }}>
                        Share Ticket
                      </button>
                      <button className="btn-primary" style={{ flex: "1 1 100%", padding: "5px", fontSize: "10px", height: "36px", backgroundColor: "var(--ksrtc-red)", color: "white", border: "none" }} onClick={() => {
                        const qs = new URLSearchParams({
                          pnr: ticket.pnr,
                          passengerName: ticket.passenger,
                          phoneNumber: ticket.phone || "N/A",
                          origin: ticket.origin,
                          destination: ticket.destination,
                          travelDate: ticket.date,
                          fare: ticket.fare,
                          busName: ticket.busName,
                          busNumber: ticket.busNumber || `KL-15-SW-${Math.floor(1000 + Math.random() * 9000)}`
                        }).toString();
                        window.open(`/api/download-ticket?${qs}`, "_blank");
                      }}>
                        Download Status Certificate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "track" && (
          <LiveTracker
            activeBus={activeBus}
            onSetBusActive={setActiveBus}
          />
        )}

        {activeTab === "food" && (
          <FoodStopMap
            activeBus={activeBus}
          />
        )}

        {activeTab === "more" && (
          <div style={{ padding: "16px", overflowY: "auto", flex: 1 }}>
            
            {activeMorePanel === "menu" && (
              <>
                <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "12px" }}>🛠️ {t("more_services_controls")}</h2>
                
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px" }}>
                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("concession")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <GraduationCap size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>{t("concession")}</span>
                  </div>

                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("depot")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <MapPin size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>{t("find_depot")}</span>
                  </div>

                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("lost")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <Package size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>{t("lost_found")}</span>
                  </div>

                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("scanner")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <QrCode size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>ETM QR Feedback</span>
                  </div>

                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("parking")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <Car size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>Station Parking</span>
                  </div>

                  <div className="ksrtc-card card-level-1" onClick={() => setActiveMorePanel("policy")} style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, textAlign: "center", border: "0.5px solid var(--border)", padding: "12px" }}>
                    <FileText size={20} color="var(--ksrtc-red)" />
                    <span style={{ fontSize: "12px", fontWeight: "bold" }}>Transit Policy</span>
                  </div>
                </div>

                {/* Emergency distress button at the bottom */}
                <div style={{ marginTop: "20px" }}>
                  <SOSButton activeBus={activeBus} />
                </div>

                {/* Hidden password-gated admin portal */}
                <div style={{ textAlign: "center", marginTop: "30px", opacity: 0.1 }}>
                  <button onClick={() => { setActiveTab("admin"); window.location.hash = "#admin"; }} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "10px", cursor: "pointer" }}>
                    Admin Control Terminal Login
                  </button>
                </div>
              </>
            )}

            {/* Back to more menu handler */}
            {activeMorePanel !== "menu" && (
              <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
                <button
                  className="btn-secondary"
                  style={{ alignSelf: "flex-start", marginBottom: "12px", padding: "4px 12px", fontSize: "11px", height: "30px", width: "auto" }}
                  onClick={() => setActiveMorePanel("menu")}
                >
                  {t("back_to_more_panel")}
                </button>
                
                {activeMorePanel === "concession" && <StudentConcession />}
                {activeMorePanel === "depot" && <DepotFinder />}
                {activeMorePanel === "lost" && <LostFound />}
                {activeMorePanel === "scanner" && <QRScanner />}
                {activeMorePanel === "parking" && <ParkingReservation />}
                
                {activeMorePanel === "policy" && (
                  <div className="ksrtc-card card-level-1" style={{ overflowY: "auto", border: "1px solid var(--border)" }}>
                    <h3 style={{ fontSize: "14px", fontWeight: "700", borderBottom: "1px solid var(--border)", paddingBottom: "6px", marginBottom: "10px", color: "var(--ksrtc-red)" }}>2025 KSRTC Transit Regulations</h3>
                    
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px", fontSize: "12px" }}>
                      <div>
                        <strong>1. Real-time Flexi Fare System</strong>
                        <p style={{ color: "var(--text-secondary)", fontSize: "11px", marginTop: 2 }}>Fares automatically adjust based on occupancy levels and booking dates. Peak weekend multipliers (+20%) and off-peak midweek discounts (-15%) apply.</p>
                      </div>
                      <div>
                        <strong>2. Student Digital Concessions</strong>
                        <p style={{ color: "var(--text-secondary)", fontSize: "11px", marginTop: 2 }}>Physical concession booklets have been phased out. Digital QR passes with school (75% waiver) and college (50% waiver) quotas are verified instantly.</p>
                      </div>
                      <div>
                        <strong>3. SWIFT Fleet Operations</strong>
                        <p style={{ color: "var(--text-secondary)", fontSize: "11px", marginTop: 2 }}>SWIFT premium intercity buses (Gajaraj Sleeper, Minnal) operate as a dedicated subsidiary. They are scheduled to merge back into KSRTC in 2031.</p>
                      </div>
                      <div>
                        <strong>4. Smart UPI/QR payments</strong>
                        <p style={{ color: "var(--text-secondary)", fontSize: "11px", marginTop: 2 }}>All conductor ETM ticketing machines feature dynamic UPI display nodes. GPay, PhonePe, and major wallet cards are supported.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "admin" && (
          <AdminDashboard />
        )}
      </main>

      {/* Dynamic Notifications overlay drawer */}
      {showNotificationDrawer && (
        <div style={{
          position: "absolute",
          top: 56,
          bottom: 68,
          left: 0,
          right: 0,
          zIndex: 50,
          borderLeft: "1px solid var(--border)",
          backgroundColor: theme === 'dark' ? 'rgba(28,28,30,0.97)' : 'rgba(255,255,255,0.97)',
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)"
        }}>
          <div style={{ padding: "16px", position: "relative", height: "100%", display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
              <h3 style={{ fontSize: "13px", color: "var(--ksrtc-red)", fontWeight: "bold" }}>System Alert Terminal</h3>
              <button onClick={() => setShowNotificationDrawer(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "18px", cursor: "pointer" }}>×</button>
            </div>
            
            <div style={{ display: "flex", flexDirection: "column", gap: 8, overflowY: "auto" }}>
              {notifications.map((n) => {
                const isRead = readNotifications.includes(n.id);
                return (
                  <div
                    key={n.id}
                    className="ksrtc-card"
                    style={{
                      fontSize: "11px",
                      opacity: isRead ? 0.55 : 1,
                      borderLeft: isRead ? undefined : "3px solid var(--ksrtc-red)",
                      cursor: "pointer"
                    }}
                    onClick={() => {
                      const updated = [...readNotifications, n.id];
                      setReadNotifications(updated);
                      localStorage.setItem("ksrtc_read_notifs", JSON.stringify(updated));
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 2 }}>
                      <strong>{n.icon} {n.title}</strong>
                      <span style={{ fontSize: "9px", color: "var(--text-muted)", whiteSpace: "nowrap", marginLeft: 6 }}>{n.time}</span>
                    </div>
                    <p style={{ color: "var(--text-secondary)", marginTop: 2 }}>{n.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Floating Kuttan AI FAB */}
      {activeTab !== "admin" && !showChatDrawer && (
        <button
          onClick={() => setShowChatDrawer(true)}
          className="chat-fab-bob"
          style={{
            position: "absolute",
            bottom: "84px",
            right: "16px",
            zIndex: 90,
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            backgroundColor: "var(--ksrtc-red)",
            color: "#FFFFFF",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            transition: "transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1)",
            boxShadow: "none"
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = "scale(0.92)"}
          onMouseUp={(e) => e.currentTarget.style.transform = ""}
          onMouseLeave={(e) => e.currentTarget.style.transform = ""}
        >
          <Bot size={24} />
        </button>
      )}

      {/* Journey Feedback Modal */}
      {showFeedback && feedbackTicket && (
        <JourneyFeedback
          ticket={feedbackTicket}
          onDismiss={() => { setShowFeedback(false); setFeedbackTicket(null); }}
        />
      )}

      {/* Kuttan AI Chat Slide-up Drawer */}
      {showChatDrawer && (
        <div
          className="card-level-2"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "88vh",
            zIndex: 200,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            borderTopLeftRadius: "var(--radius-xl)",
            borderTopRightRadius: "var(--radius-xl)",
            boxShadow: "0 -4px 24px rgba(0,0,0,0.3)"
          }}
        >
          <KuttanAI
            onClose={() => setShowChatDrawer(false)}
            setActiveTab={setActiveTab}
            handleSetTrackBus={handleSetTrackBus}
            setActiveMorePanel={setActiveMorePanel}
          />
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (Hidden for admin desk view to preserve space) */}
      {activeTab !== "admin" && (
        <nav style={{
          display: "flex",
          justifyContent: "space-around",
          alignItems: "center",
          height: "68px",
          paddingBottom: "max(12px, env(safe-area-inset-bottom))",
          zIndex: 20,
          position: "relative",
          backgroundColor: theme === 'dark' ? 'rgba(13,13,13,0.90)' : 'rgba(255,255,255,0.92)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderTop: '2.5px solid #FFD600'
        }}>
          <button
            onClick={() => { setActiveTab("home"); window.location.hash = ""; }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              color: activeTab === "home" ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              gap: 2,
              flex: 1,
              height: "100%",
              position: "relative"
            }}
          >
            {activeTab === "home" && (
              <span style={{
                width: "28px",
                height: "3px",
                backgroundColor: "var(--ksrtc-red)",
                borderRadius: "2px",
                position: "absolute",
                top: 0
              }} />
            )}
            <Home size={22} />
            <span style={{ fontSize: "10px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.04em" }}>{t("home")}</span>
          </button>

          <button
            onClick={() => { setActiveTab("tickets"); window.location.hash = ""; }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              color: activeTab === "tickets" ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              gap: 2,
              flex: 1,
              height: "100%",
              position: "relative"
            }}
          >
            {activeTab === "tickets" && (
              <span style={{
                width: "28px",
                height: "3px",
                backgroundColor: "var(--ksrtc-red)",
                borderRadius: "2px",
                position: "absolute",
                top: 0
              }} />
            )}
            <Ticket size={22} />
            <span style={{ fontSize: "10px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.04em" }}>{t("my_tickets")}</span>
          </button>

          <button
            onClick={() => { setActiveTab("track"); window.location.hash = ""; }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              color: activeTab === "track" ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              gap: 2,
              flex: 1,
              height: "100%",
              position: "relative"
            }}
          >
            {activeTab === "track" && (
              <span style={{
                width: "28px",
                height: "3px",
                backgroundColor: "var(--ksrtc-red)",
                borderRadius: "2px",
                position: "absolute",
                top: 0
              }} />
            )}
            <Navigation size={22} />
            <span style={{ fontSize: "10px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.04em" }}>{t("track")}</span>
          </button>

          <button
            onClick={() => { setActiveTab("food"); window.location.hash = ""; }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              color: activeTab === "food" ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              gap: 2,
              flex: 1,
              height: "100%",
              position: "relative"
            }}
          >
            {activeTab === "food" && (
              <span style={{
                width: "28px",
                height: "3px",
                backgroundColor: "var(--ksrtc-red)",
                borderRadius: "2px",
                position: "absolute",
                top: 0
              }} />
            )}
            <Utensils size={22} />
            <span style={{ fontSize: "10px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.04em" }}>{t("food")}</span>
          </button>

          <button
            onClick={() => { setActiveTab("more"); setActiveMorePanel("menu"); window.location.hash = ""; }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              background: "none",
              border: "none",
              color: activeTab === "more" ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              gap: 2,
              flex: 1,
              height: "100%",
              position: "relative"
            }}
          >
            {activeTab === "more" && (
              <span style={{
                width: "28px",
                height: "3px",
                backgroundColor: "var(--ksrtc-red)",
                borderRadius: "2px",
                position: "absolute",
                top: 0
              }} />
            )}
            <MoreHorizontal size={22} />
            <span style={{ fontSize: "10px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.04em" }}>{t("more")}</span>
          </button>
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </I18nProvider>
  );
}
