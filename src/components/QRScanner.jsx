import React, { useState } from "react";
import { QrCode, Star, ShieldCheck, Camera } from "lucide-react";
import { useTranslation } from "../i18n";
import { formatIST } from "../lib/time";

export default function QRScanner() {
  const { t } = useTranslation();
  const [scanning, setScanning] = useState(false);
  const [busNo, setBusNo] = useState("");
  const [scanned, setScanned] = useState(false);
  const [ratings, setRatings] = useState({
    cleanliness: 5,
    punctuality: 5,
    driving: 5,
    staff: 5
  });
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const startScan = () => {
    setScanning(true);
    setScanned(false);
    setSubmitted(false);

    // Simulate camera scan delay
    setTimeout(() => {
      setScanning(false);
      // Generate a mock bus register
      const mockBuses = ["KL-15-A-8756", "KL-15-A-1024", "KL-15-SWIFT-092", "KL-15-SWIFT-164"];
      const randomBus = mockBuses[Math.floor(Math.random() * mockBuses.length)];
      setBusNo(randomBus);
      setScanned(true);
      if (navigator.vibrate) {
        navigator.vibrate([100, 50, 100]); // double beep vibe
      }
    }, 2000);
  };

  const handleRatingChange = (category, value) => {
    setRatings(prev => ({
      ...prev,
      [category]: value
    }));
  };

  const handleFeedbackSubmit = (e) => {
    e.preventDefault();
    if (!busNo) return;

    const avgRating = (ratings.cleanliness + ratings.punctuality + ratings.driving + ratings.staff) / 4;
    
    const feedbackItem = {
      busNo,
      ratings: { ...ratings },
      avgRating: parseFloat(avgRating.toFixed(1)),
      comment,
      timestamp: formatIST(new Date())
    };

    // Save into feedbackLog
    const stored = JSON.parse(localStorage.getItem("ksrtc_feedbackLog") || "[]");
    stored.unshift(feedbackItem);
    localStorage.setItem("ksrtc_feedbackLog", JSON.stringify(stored));

    if (navigator.vibrate) {
      navigator.vibrate(150);
    }

    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setScanned(false);
      setComment("");
      setBusNo("");
    }, 3000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>📲 Smart ETM QR Feedback</h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Scan the QR code printed on your conductor ETM receipt to rate your journey quality.
        </p>
      </div>

      {!scanned ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, gap: 16 }}>
          {scanning ? (
            <div className="ksrtc-card card-level-1" style={{ width: "100%", maxWidth: "300px", padding: "30px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, border: "1px solid var(--border)" }}>
              <div style={{ position: "relative", width: "120px", height: "120px", border: "2px solid var(--ksrtc-red)", borderRadius: "8px", overflow: "hidden" }}>
                {/* Horizontal scanner beam animation */}
                <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "2px", backgroundColor: "var(--ksrtc-red)", animation: "scanBeam 1.5s linear infinite" }} />
                <QrCode size={116} color="var(--text-muted)" style={{ padding: 10 }} />
              </div>
              <span style={{ fontSize: "12px", color: "var(--ksrtc-red)", fontWeight: "700" }}>Initializing Optical Lens...</span>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, width: "100%" }}>
              <button
                onClick={startScan}
                className="btn-primary"
                style={{ width: "200px", height: "50px", fontSize: "14px" }}
              >
                <Camera size={18} />
                Open QR Scanner
              </button>
              
              <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ height: "1px", backgroundColor: "var(--border)", flex: 1 }} />
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>OR LOG MANUALLY</span>
                <div style={{ height: "1px", backgroundColor: "var(--border)", flex: 1 }} />
              </div>

              <div className="ksrtc-card card-level-1" style={{ width: "100%", border: "1px solid var(--border)" }}>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "6px" }}>Conductor ETM Receipt Bus ID</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    placeholder="e.g. KL-15-A-1024"
                    value={busNo}
                    onChange={(e) => setBusNo(e.target.value.toUpperCase())}
                    style={{ flex: 1 }}
                  />
                  <button className="btn-secondary" style={{ width: "100px", height: "52px" }} onClick={() => busNo && setScanned(true)}>
                    Check In
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)", borderTop: "2px solid var(--ksrtc-red)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: "8px", marginBottom: "12px" }}>
            <span style={{ fontSize: "13px", fontWeight: "bold", color: "var(--text-primary)" }}>Checked in: {busNo}</span>
            <span style={{ fontSize: "11px", color: "var(--success)", fontWeight: "bold" }}>Verified Pass ✓</span>
          </div>

          {submitted ? (
            <div style={{ textAlign: "center", padding: "20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={36} color="var(--success)" />
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Thank You!</h4>
              <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                Your service ratings have been dispatched to quality management terminals.
              </p>
            </div>
          ) : (
            <form onSubmit={handleFeedbackSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {/* Category star ratings */}
              {["Cleanliness", "Punctuality", "Driving Quality", "Staff Behavior"].map((cat) => {
                const id = cat.toLowerCase().split(" ")[0];
                const currentRating = ratings[id];
                return (
                  <div key={cat} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>{cat}</span>
                    <div style={{ display: "flex", gap: "4px" }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          size={16}
                          onClick={() => handleRatingChange(id, star)}
                          fill={star <= currentRating ? "var(--ksrtc-red)" : "none"}
                          color={star <= currentRating ? "var(--ksrtc-red)" : "var(--text-muted)"}
                          style={{ cursor: "pointer" }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "6px" }}>Passenger Comment & Suggestions</label>
                <textarea
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share details on driving behavior, AC quality, or seat hygiene..."
                  rows={3}
                  style={{ resize: "none" }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setScanned(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                  Submit Ratings
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Embedded scanner styles in component */}
      <style>{`
        @keyframes scanBeam {
          0% { top: 0; }
          50% { top: 120px; }
          100% { top: 0; }
        }
      `}</style>
    </div>
  );
}
