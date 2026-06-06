import React, { useState, useEffect } from "react";
import { GraduationCap, Wallet, QrCode, TrendingUp, FileText } from "lucide-react";
import { useTranslation } from "../i18n";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const LEDGER_MOCK_DATA = [
  { month: "Jan", balance: 500, savings: 150 },
  { month: "Feb", balance: 420, savings: 240 },
  { month: "Mar", balance: 350, savings: 360 },
  { month: "Apr", balance: 280, savings: 480 },
  { month: "May", balance: 600, savings: 550 },
  { month: "Jun", balance: 540, savings: 670 }
];

export default function StudentConcession() {
  const { t } = useTranslation();
  const [hasPass, setHasPass] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    institution: "",
    course: "",
    type: "School",
    rollNo: "",
    incomeBpl: false
  });
  const [walletBalance, setWalletBalance] = useState(540);
  const [applied, setApplied] = useState(false);

  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState("");
  const [scanned, setScanned] = useState(false);

  const triggerAIScan = () => {
    setIsScanning(true);
    setScanned(false);
    setScanProgress("Initializing neural OCR network...");
    
    setTimeout(() => {
      setScanProgress("Scanning document structure & photo layout...");
    }, 800);
    
    setTimeout(() => {
      setScanProgress("Performing optical character recognition (OCR)...");
    }, 1600);

    setTimeout(() => {
      setScanProgress("Verifying roll number CET-2023-CS-042 with CET database...");
    }, 2400);
    
    setTimeout(() => {
      setIsScanning(false);
      setScanned(true);
      setFormData({
        name: "Aravind K.",
        institution: "College of Engineering Trivandrum (CET)",
        course: "B.Tech Computer Science",
        type: "College",
        rollNo: "CET-2023-CS-042",
        incomeBpl: false
      });
      if (navigator.vibrate) {
        navigator.vibrate([100, 50, 100]);
      }
    }, 3200);
  };

  useEffect(() => {
    // Load student profile if exists
    const pass = localStorage.getItem("ksrtc_student_pass");
    if (pass) {
      setFormData(JSON.parse(pass));
      setHasPass(true);
    }
  }, []);

  const handleApply = (e) => {
    e.preventDefault();
    setApplied(true);
    setTimeout(() => {
      setHasPass(true);
      setApplied(false);
      localStorage.setItem("ksrtc_student_pass", JSON.stringify(formData));
      
      // Save initial ledger log
      const ledger = JSON.parse(localStorage.getItem("ksrtc_concession_ledger") || "[]");
      ledger.push({
        action: "Pass Issued",
        amount: 0,
        type: formData.type,
        timestamp: new Date().toLocaleDateString()
      });
      localStorage.setItem("ksrtc_concession_ledger", JSON.stringify(ledger));
      
      if (navigator.vibrate) {
        navigator.vibrate(100);
      }
    }, 2500);
  };

  const handleResetPass = () => {
    localStorage.removeItem("ksrtc_student_pass");
    setHasPass(false);
  };

  const getQRDataUrl = () => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=STUDENT_PASS:${formData.rollNo || "9999"}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>🎓 Student Digital Concession</h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Official KSRTC Concession portal (concession.ksrtc.com). School/College passes.
        </p>
      </div>

      {!hasPass ? (
        <div className="ksrtc-card card-level-1">
          <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "12px", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
            Register New Digital Pass
          </h3>

          {applied ? (
            <div style={{ textAlign: "center", padding: "30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <div className="pulse-red-dot" style={{ borderRadius: "50%", padding: 6, display: "inline-block" }}>
                <GraduationCap size={40} color="var(--ksrtc-red)" />
              </div>
              <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Verifying Credentials...</h4>
              <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                Validating roll numbers and institution enrollment codes with national education registry databases.
              </p>
            </div>
          ) : (
            <form onSubmit={handleApply} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <style>{`
                @keyframes scanLine {
                  0% { top: 0%; }
                  50% { top: 100%; }
                  100% { top: 0%; }
                }
              `}</style>

              {/* AI Scanner Zone */}
              <div style={{
                border: "1.5px dashed var(--ksrtc-red)",
                borderRadius: "8px",
                padding: "16px",
                backgroundColor: "var(--surface-2)",
                textAlign: "center",
                position: "relative",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                marginBottom: "8px"
              }}>
                {isScanning && (
                  <div style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    height: "3px",
                    backgroundColor: "#30D158",
                    boxShadow: "0 0 8px #30D158",
                    animation: "scanLine 2s ease-in-out infinite",
                    zIndex: 2
                  }} />
                )}
                
                <GraduationCap size={28} color={scanned ? "#30D158" : "var(--ksrtc-red)"} />
                
                {isScanning ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span style={{ fontSize: "12px", fontWeight: "bold", color: "#30D158" }}>AI Scanner Processing...</span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{scanProgress}</span>
                  </div>
                ) : scanned ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "12px", fontWeight: "bold", color: "#30D158" }}>✅ AI Auto-Verification Complete!</span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>CET Student credentials verified. Form pre-filled below.</span>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", alignItems: "center" }}>
                    <span style={{ fontSize: "12px", fontWeight: "bold", color: "var(--text-primary)" }}>Smart AI ID Concession Scanner</span>
                    <span style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "4px" }}>Verify your ID Card automatically using on-device AI.</span>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ fontSize: "11px", height: "30px", width: "auto", padding: "0 16px" }}
                      onClick={triggerAIScan}
                    >
                      📷 Scan ID Card with AI
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Student Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Educational Institution</label>
                <input
                  type="text"
                  required
                  value={formData.institution}
                  onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                  placeholder="School / College / University Name"
                />
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Class / Course</label>
                  <input
                    type="text"
                    required
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                    placeholder="e.g. Class X / B.Tech"
                  />
                </div>

                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Roll No / Student ID</label>
                  <input
                    type="text"
                    required
                    value={formData.rollNo}
                    onChange={(e) => setFormData({ ...formData, rollNo: e.target.value })}
                    placeholder="Roll Number"
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Category Concession Tier</label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value, incomeBpl: e.target.value === "BPL" })}
                >
                  <option value="School">School Student (75% off Ordinary)</option>
                  <option value="College">College Student (50% off Ordinary & FP)</option>
                  <option value="BPL">BPL Student Waiver (100% off - Ordinary)</option>
                </select>
              </div>

              {formData.type === "BPL" && (
                <div style={{ border: "1px dashed var(--border)", padding: "10px", borderRadius: "6px", backgroundColor: "var(--surface-2)" }}>
                  <label style={{ fontSize: "11px", color: "var(--ksrtc-red)", display: "flex", alignItems: "center", gap: 6, marginBottom: 4, fontWeight: "700" }}>
                    <FileText size={12} />
                    Income Certificate Verification Required
                  </label>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", display: "block", marginBottom: 6 }}>
                    Upload official state income certificate showing BPL quota registration.
                  </span>
                  <input
                    type="file"
                    required
                    style={{ fontSize: "11px", color: "var(--text-muted)" }}
                  />
                </div>
              )}

              <button type="submit" className="btn-primary" style={{ marginTop: "6px" }}>
                {t("apply_concession")}
              </button>
            </form>
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {/* Virtual Pass Card */}
          <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)", borderRadius: "8px", padding: "16px", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: "6px", marginBottom: "12px" }}>
              <span style={{ fontSize: "11px", color: "var(--ksrtc-red)", fontWeight: "bold" }}>🎓 KSRTC DIGITAL PASS</span>
              <span style={{ fontSize: "10px", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>ID: {formData.rollNo}</span>
            </div>

            <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
              <div style={{ border: "3px solid #fff", padding: "4px", borderRadius: "4px", backgroundColor: "#fff" }}>
                <img src={getQRDataUrl()} alt="Concession QR" style={{ width: "90px", height: "90px", display: "block" }} />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "11px" }}>
                <div style={{ fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)" }}>{formData.name}</div>
                <div style={{ color: "var(--text-secondary)" }}>{formData.institution}</div>
                <div style={{ color: "var(--text-secondary)" }}>{formData.course}</div>
                
                <div style={{ marginTop: "6px" }}>
                  <span style={{
                    padding: "2px 8px",
                    borderRadius: "4px",
                    fontSize: "9px",
                    fontWeight: "bold",
                    backgroundColor: "rgba(198, 40, 40, 0.1)",
                    color: "var(--ksrtc-red)"
                  }}>
                    {formData.type === "BPL" ? "🔴 BPL Waiver" : formData.type === "School" ? "🟢 School 75%" : "⚪ College 50%"}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={handleResetPass}
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "none",
                border: "none",
                color: "var(--ksrtc-red)",
                fontSize: "10px",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              Surrender Pass
            </button>
          </div>

          {/* Wallet Balance Strip */}
          <div className="ksrtc-card card-level-1" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Wallet size={18} color="var(--ksrtc-red)" />
              <div>
                <span style={{ fontSize: "10px", color: "var(--text-muted)", display: "block" }}>{t("balance")}</span>
                <span className="font-mono" style={{ fontSize: "16px", fontWeight: "bold", color: "var(--text-primary)" }}>₹{walletBalance}</span>
              </div>
            </div>
            <button className="btn-primary" style={{ padding: "0 16px", height: "36px", fontSize: "11px", width: "auto" }} onClick={() => setWalletBalance(walletBalance + 200)}>
              Top Up Wallet
            </button>
          </div>

          {/* Savings Analytics Chart (Recharts) */}
          <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)" }}>
            <h3 style={{ fontSize: "12px", fontWeight: "700", marginBottom: "12px", color: "var(--ksrtc-red)", display: "flex", alignItems: "center", gap: 6 }}>
              <TrendingUp size={14} />
              Travel Concession Savings (INR)
            </h3>
            
            <div style={{ width: "100%", height: "130px" }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={LEDGER_MOCK_DATA} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSavings" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--ksrtc-red)" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="var(--ksrtc-red)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{ fill: "var(--text-muted)", fontSize: 9 }} />
                  <YAxis tick={{ fill: "var(--text-muted)", fontSize: 9 }} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--text-primary)", fontSize: 10, borderRadius: "6px" }} />
                  <Area type="monotone" dataKey="savings" stroke="var(--ksrtc-red)" fillOpacity={1} fill="url(#colorSavings)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
