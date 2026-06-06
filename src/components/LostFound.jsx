import React, { useState, useEffect } from "react";
import { Package, Calendar, FileText, CheckCircle } from "lucide-react";
import { useTranslation } from "../i18n";

export default function LostFound() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    busNo: "",
    dateLost: "",
    contact: "",
    photoUrl: ""
  });

  useEffect(() => {
    // Load lost claims
    const stored = JSON.parse(localStorage.getItem("ksrtc_lostItems") || "[]");
    setItems(stored);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.title || !formData.busNo) return;

    // Use a default mock thumbnail image if none is provided
    const payload = {
      ...formData,
      id: "LF" + Math.floor(1000 + Math.random() * 9000),
      status: "Submitted",
      photoUrl: formData.photoUrl || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=120&auto=format&fit=crop&q=60", // Backpack placeholder
      timestamp: new Date().toLocaleDateString()
    };

    const updated = [payload, ...items];
    setItems(updated);
    localStorage.setItem("ksrtc_lostItems", JSON.stringify(updated));

    // Also notify Admin registry
    const registry = JSON.parse(localStorage.getItem("ksrtc_registry_lost") || "[]");
    registry.unshift(payload);
    localStorage.setItem("ksrtc_registry_lost", JSON.stringify(registry));

    if (navigator.vibrate) {
      navigator.vibrate(100);
    }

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
    }, 2500);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700" }}>📦 {t("lost_found")}</h2>
        <button className="btn-primary" style={{ padding: "0 14px", height: "36px", fontSize: "11px", width: "auto" }} onClick={() => setShowForm(!showForm)}>
          {showForm ? t("view_claims") : t("report_lost")}
        </button>
      </div>

      {showForm ? (
        <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)" }}>
          <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "12px", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
            {t("submit_baggage_claim")}
          </h3>

          {success ? (
            <div style={{ textAlign: "center", padding: "30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <CheckCircle size={40} color="var(--success)" />
                <h4 style={{ fontSize: "14px", fontWeight: "700" }}>{t("report_registered")}</h4>
              <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                Your ticket claim ID has been registered. KSRTC conductors and depot supervisors have been notified.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Item Category / Name</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Leather Wallet / Black Laptop Bag"
                />
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Bus Number / Route Code</label>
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
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Date Misplaced</label>
                  <input
                    type="date"
                    required
                    value={formData.dateLost}
                    onChange={(e) => setFormData({ ...formData, dateLost: e.target.value })}
                  />
                </div>

                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Contact Phone</label>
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
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Item Description & Seating Spot</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Include color, brand, or seat location details (e.g. left near row 8)"
                  rows={3}
                  style={{ resize: "none" }}
                />
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Photo Reference URL (Optional)</label>
                <input
                  type="url"
                  value={formData.photoUrl}
                  onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                  placeholder="Paste image link for reference"
                />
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
              <div key={item.id} className="ksrtc-card card-level-1" style={{ display: "flex", gap: "12px", alignItems: "center", border: "1px solid var(--border)" }}>
                <img
                  src={item.photoUrl}
                  alt="Item reference thumbnail"
                  style={{ width: "50px", height: "50px", objectFit: "cover", borderRadius: "6px", border: "1px solid var(--border)" }}
                />

                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "13px", fontWeight: "bold", color: "var(--text-primary)" }}>{item.title}</span>
                    <span style={{
                      fontSize: "9px",
                      fontWeight: "bold",
                      backgroundColor: "rgba(198, 40, 40, 0.1)",
                      color: "var(--ksrtc-red)",
                      padding: "2px 8px",
                      borderRadius: "4px"
                    }}>
                      {item.status}
                    </span>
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
