import React, { useState, useEffect } from "react";
import { Package, CheckCircle, Search, AlertTriangle } from "lucide-react";
import { useTranslation } from "../i18n";

export default function LostFound() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [success, setSuccess] = useState(false);
  const [reportType, setReportType] = useState("Lost"); // "Lost" | "Found"
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    busNo: "",
    dateLost: "",
    contact: "",
    photoUrl: ""
  });

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem("ksrtc_lostItems") || "[]");
    setItems(stored);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.busNo) return;

    const payload = {
      ...formData,
      type: reportType,
      photoUrl:
        formData.photoUrl ||
        "https://images.unsplash.com/photo-1544816155-12df9643f363?w=120&auto=format&fit=crop&q=60"
    };

    try {
      // Send to backend for persistence
      console.log("📤 Submitting Lost & Found report to backend...");
      const response = await fetch("/api/lost-found-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to submit report");
      }

      const result = await response.json();
      console.log("✅ Report submitted successfully:", result.id);
      
      const finalPayload = {
        ...result,
        id: result.id || (reportType === "Found" ? "FD" : "LF") + Math.floor(1000 + Math.random() * 9000),
        status: result.status || "Submitted",
        timestamp: result.timestamp || new Date().toLocaleDateString()
      };

      // Save to user-facing lost items list (local copy for offline access)
      const updated = [finalPayload, ...items];
      setItems(updated);
      localStorage.setItem("ksrtc_lostItems", JSON.stringify(updated));

      // Save to admin registry (local copy)
      const registry = JSON.parse(localStorage.getItem("ksrtc_registry_lost") || "[]");
      registry.unshift(finalPayload);
      localStorage.setItem("ksrtc_registry_lost", JSON.stringify(registry));

      // ── Push notification to user ──
      const newNotif = {
        id: `lf_${finalPayload.id}_${Date.now()}`,
        icon: reportType === "Found" ? "🟢" : "📦",
        title:
          reportType === "Found"
            ? `Item Found: ${finalPayload.title}`
            : `Lost Item Report: ${finalPayload.title}`,
        body: `${reportType} report on Bus ${finalPayload.busNo}. Claim ID: ${finalPayload.id}. Contact: ${finalPayload.contact}.`,
        time: "Just now",
        isLostFound: true
      };

      const existingNotifs = JSON.parse(
        localStorage.getItem("ksrtc_notifications") || "[]"
      );
      existingNotifs.unshift(newNotif);
      localStorage.setItem("ksrtc_notifications", JSON.stringify(existingNotifs));

      // Dispatch real-time event so App.jsx header updates instantly
      window.dispatchEvent(
        new CustomEvent("ksrtc:new_notification", { detail: newNotif })
      );

      if (navigator.vibrate) navigator.vibrate(100);

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setShowForm(false);
        setFormData({
          title: "",
          description: "",
          busNo: "",
          dateLost: "",
          contact: "",
          photoUrl: ""
        });
      }, 2800);
    } catch (error) {
      console.error("❌ Lost & Found report error:", error);
      alert("Failed to submit report. Please try again. Error: " + error.message);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700" }}>📦 {t("lost_found")}</h2>
        <button
          className="btn-primary"
          style={{ padding: "0 14px", height: "36px", fontSize: "11px", width: "auto" }}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? t("view_claims") : t("report_lost")}
        </button>
      </div>

      {showForm ? (
        <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)" }}>
          {/* Lost / Found toggle */}
          <div style={{ display: "flex", gap: "6px", marginBottom: "14px" }}>
            {["Lost", "Found"].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setReportType(type)}
                style={{
                  flex: 1,
                  height: "36px",
                  border: "none",
                  borderRadius: "8px",
                  fontWeight: "700",
                  fontSize: "12px",
                  cursor: "pointer",
                  transition: "background 150ms",
                  background:
                    reportType === type
                      ? type === "Lost"
                        ? "var(--ksrtc-red)"
                        : "#30D158"
                      : "var(--surface-2)",
                  color: reportType === type ? "#fff" : "var(--text-secondary)"
                }}
              >
                {type === "Lost" ? "🔴 I Lost Something" : "🟢 I Found Something"}
              </button>
            ))}
          </div>

          <h3 style={{ fontSize: "13px", fontWeight: "700", marginBottom: "12px", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
            {reportType === "Lost" ? "📦 Submit Lost Item Claim" : "🟢 Report Found Item"}
          </h3>

          {success ? (
            <div style={{ textAlign: "center", padding: "30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <CheckCircle size={40} color="var(--success)" />
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>{t("report_registered")}</h4>
              <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                Claim ID generated. KSRTC conductors, depot supervisors, and the{" "}
                <strong>Admin Control Terminal</strong> have been notified.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                  Item Category / Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Leather Wallet / Black Laptop Bag"
                />
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                  Bus Number / Route Code *
                </label>
                <input
                  type="text"
                  required
                  value={formData.busNo}
                  onChange={(e) => setFormData({ ...formData, busNo: e.target.value })}
                  placeholder="e.g. KL-15-A-1024 or Swift Express TVM-EKM"
                />
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                    {reportType === "Lost" ? "Date Misplaced" : "Date Found"} *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.dateLost}
                    onChange={(e) => setFormData({ ...formData, dateLost: e.target.value })}
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.contact}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                    placeholder="Contact Number"
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                  Item Description &amp; Seating Spot
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Include color, brand, or seat location details (e.g. left near row 8)"
                  rows={3}
                  style={{ resize: "none" }}
                />
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>
                  Photo Reference URL (Optional)
                </label>
                <input
                  type="url"
                  value={formData.photoUrl}
                  onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                  placeholder="Paste image link for reference"
                />
              </div>

              {/* Info banner */}
              <div style={{ display: "flex", gap: "8px", alignItems: "flex-start", backgroundColor: "rgba(198,40,40,0.07)", border: "1px solid rgba(198,40,40,0.2)", borderRadius: "8px", padding: "8px 10px", fontSize: "10px", color: "var(--text-secondary)" }}>
                <AlertTriangle size={12} color="var(--ksrtc-red)" style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Your report will instantly appear in the{" "}
                  <strong style={{ color: "var(--ksrtc-red)" }}>Admin Control Terminal</strong> and send a{" "}
                  <strong>system notification</strong> to all active users.
                </span>
              </div>

              <button type="submit" className="btn-primary" style={{ marginTop: "6px" }}>
                {t("submit_claim_report")}
              </button>
            </form>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <h3 style={{ fontSize: "13px", fontWeight: "700", color: "var(--ksrtc-red)", borderBottom: "1px solid var(--border)", paddingBottom: "6px", marginBottom: "6px" }}>
            {t("my_active_item_claims")}
          </h3>

          {items.length === 0 ? (
            <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "30px", border: "1px dashed var(--border)", borderRadius: "8px", backgroundColor: "var(--surface-1)" }}>
              <Package size={30} style={{ marginBottom: "8px", opacity: 0.3, display: "inline-block" }} />
              <div>{t("no_registered_lost_reports_terminal")}</div>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.id} className="ksrtc-card card-level-1" style={{ display: "flex", gap: "12px", alignItems: "center", border: `1px solid ${item.type === "Found" ? "rgba(48,209,88,0.3)" : "var(--border)"}`, borderLeft: `3px solid ${item.type === "Found" ? "#30D158" : "var(--ksrtc-red)"}` }}>
                <img
                  src={item.photoUrl}
                  alt="Item reference thumbnail"
                  style={{ width: "50px", height: "50px", objectFit: "cover", borderRadius: "6px", border: "1px solid var(--border)", flexShrink: 0 }}
                />
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "13px", fontWeight: "bold", color: "var(--text-primary)" }}>{item.title}</span>
                    <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                      <span style={{
                        fontSize: "9px", fontWeight: "bold",
                        backgroundColor: item.type === "Found" ? "rgba(48,209,88,0.15)" : "rgba(198,40,40,0.1)",
                        color: item.type === "Found" ? "#30D158" : "var(--ksrtc-red)",
                        padding: "2px 6px", borderRadius: "4px"
                      }}>
                        {item.type || "Lost"}
                      </span>
                      <span style={{
                        fontSize: "9px", fontWeight: "bold",
                        backgroundColor: item.status === "Resolved ✓" ? "rgba(48,209,88,0.1)" : "rgba(255,159,10,0.1)",
                        color: item.status === "Resolved ✓" ? "#30D158" : "var(--warning)",
                        padding: "2px 6px", borderRadius: "4px"
                      }}>
                        {item.status}
                      </span>
                    </div>
                  </div>
                  <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Bus No: {item.busNo}</span>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Claim ID: {item.id} | Reported: {item.timestamp}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
