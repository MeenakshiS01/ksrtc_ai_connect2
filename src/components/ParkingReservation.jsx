import React, { useState, useEffect } from "react";
import { Car, Bike, Calendar, Clock, CheckCircle, QrCode } from "lucide-react";
import { DEPOT_LIST } from "../data/depots";

export default function ParkingReservation() {
  const [selectedDepot, setSelectedDepot] = useState(DEPOT_LIST[0].id);
  const [vehicleType, setVehicleType] = useState("2wheeler"); // 2wheeler / 4wheeler
  const [vehicleNo, setVehicleNo] = useState("");
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState("4"); // hours
  const [reservation, setReservation] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Load parking history
    const stored = JSON.parse(localStorage.getItem("ksrtc_parking_reservations") || "[]");
    setHistory(stored);
  }, []);

  const handleReserve = (e) => {
    e.preventDefault();
    if (!vehicleNo || !date) return;

    setLoading(true);
    setTimeout(() => {
      const depotObj = DEPOT_LIST.find(d => d.id === selectedDepot);
      const rate = vehicleType === "2wheeler" ? 10 : 25;
      const totalCost = rate * parseInt(duration);

      const payload = {
        id: "PK" + Math.floor(100000 + Math.random() * 900000),
        depotName: depotObj.name,
        vehicleType,
        vehicleNo: vehicleNo.toUpperCase(),
        date,
        duration,
        cost: totalCost,
        bay: (vehicleType === "2wheeler" ? "M-" : "C-") + Math.floor(1 + Math.random() * 50),
        timestamp: new Date().toLocaleDateString()
      };

      const updated = [payload, ...history];
      setHistory(updated);
      localStorage.setItem("ksrtc_parking_reservations", JSON.stringify(updated));
      setReservation(payload);
      setLoading(false);

      if (navigator.vibrate) {
        navigator.vibrate(100);
      }
    }, 1500);
  };

  const getQRDataUrl = (id) => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=PARKING_RESERVATION:${id}`;
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>🚗 Station Parking Reservation</h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Pre-book parking slots at KSRTC terminal hubs. Seamless first-mile/last-mile transit solution.
        </p>
      </div>

      {!reservation ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Reserve Form */}
          <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "700", marginBottom: "12px", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
              Book Parking Slot
            </h3>

            {loading ? (
              <div style={{ textAlign: "center", padding: "30px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                <div className="pulse-red-dot" style={{ borderRadius: "50%", padding: 4, display: "inline-block" }}>
                  <Car size={32} color="var(--ksrtc-red)" />
                </div>
                <h4 style={{ fontSize: "14px", fontWeight: "700" }}>Securing Station Parking Bay...</h4>
              </div>
            ) : (
              <form onSubmit={handleReserve} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Boarding Hub Terminal</label>
                  <select value={selectedDepot} onChange={(e) => setSelectedDepot(e.target.value)}>
                    {DEPOT_LIST.map((depot) => (
                      <option key={depot.id} value={depot.id}>{depot.name} ({depot.zone})</option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "flex", gap: "12px" }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Vehicle Type</label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        onClick={() => setVehicleType("2wheeler")}
                        className="btn-secondary"
                        style={{
                          flex: 1,
                          height: "44px",
                          borderColor: vehicleType === "2wheeler" ? "var(--ksrtc-red)" : "var(--border)",
                          color: vehicleType === "2wheeler" ? "var(--ksrtc-red)" : "var(--text-secondary)",
                          gap: "6px"
                        }}
                      >
                        <Bike size={16} />
                        2-Wheeler
                      </button>
                      <button
                        type="button"
                        onClick={() => setVehicleType("4wheeler")}
                        className="btn-secondary"
                        style={{
                          flex: 1,
                          height: "44px",
                          borderColor: vehicleType === "4wheeler" ? "var(--ksrtc-red)" : "var(--border)",
                          color: vehicleType === "4wheeler" ? "var(--ksrtc-red)" : "var(--text-secondary)",
                          gap: "6px"
                        }}
                      >
                        <Car size={16} />
                        4-Wheeler
                      </button>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Vehicle Plate No</label>
                    <input
                      type="text"
                      required
                      value={vehicleNo}
                      onChange={(e) => setVehicleNo(e.target.value)}
                      placeholder="e.g. KL-15-A-1024"
                    />
                  </div>

                  <div style={{ width: "100px" }}>
                    <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Duration</label>
                    <select value={duration} onChange={(e) => setDuration(e.target.value)}>
                      <option value="2">2 Hrs</option>
                      <option value="4">4 Hrs</option>
                      <option value="8">8 Hrs</option>
                      <option value="12">12 Hrs</option>
                      <option value="24">24 Hrs</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)", display: "block", marginBottom: "4px" }}>Parking Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>

                <div style={{ borderTop: "1px dashed var(--border)", paddingTop: "10px", marginTop: "4px", display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                  <span style={{ color: "var(--text-secondary)" }}>Est Cost:</span>
                  <span className="font-mono" style={{ fontWeight: "bold", color: "var(--ksrtc-red)" }}>
                    ₹{parseInt(duration) * (vehicleType === "2wheeler" ? 10 : 25)}
                  </span>
                </div>

                <button type="submit" className="btn-primary" style={{ marginTop: "6px" }}>
                  Confirm Reservation Slot
                </button>
              </form>
            )}
          </div>

          {/* Parking History List */}
          {history.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <h3 style={{ fontSize: "13px", fontWeight: "700", color: "var(--ksrtc-red)", borderBottom: "1px solid var(--border)", paddingBottom: "6px" }}>
                Active / Past Reservations
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {history.map((item) => (
                  <div key={item.id} className="ksrtc-card card-level-1" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--border)", padding: "12px" }}>
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: "bold", color: "var(--text-primary)" }}>{item.depotName}</div>
                      <div style={{ fontSize: "10px", color: "var(--text-muted)", marginTop: "2px" }}>
                        {item.vehicleNo} ({item.vehicleType === "2wheeler" ? "2-Wheeler" : "4-Wheeler"}) · Bay {item.bay}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "12px", fontWeight: "bold", color: "var(--ksrtc-red)", fontFamily: "var(--font-mono)" }}>₹{item.cost}</div>
                      <button className="btn-ghost-chip" style={{ fontSize: "9px", height: "22px", padding: "0 6px", marginTop: "4px" }} onClick={() => setReservation(item)}>
                        View Pass
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Reserved Ticket View */
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div className="ksrtc-card card-level-1" style={{ border: "1px solid var(--border)", padding: "20px", display: "flex", flexDirection: "column", gap: "16px", position: "relative" }}>
            <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: "8px" }}>
              <div>
                <span style={{ fontSize: "11px", color: "var(--ksrtc-red)", fontWeight: "bold" }}>🚗 PARKING RESERVED</span>
                <h4 style={{ fontSize: "14px", fontWeight: "bold", color: "var(--text-primary)", marginTop: "2px" }}>{reservation.depotName}</h4>
              </div>
              <div style={{ textAlign: "right", fontFamily: "var(--font-mono)", fontSize: "11px" }}>
                <div style={{ color: "var(--text-primary)", fontWeight: "bold" }}>ID: {reservation.id}</div>
                <div style={{ color: "var(--text-muted)", marginTop: "2px" }}>{reservation.date}</div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
              <div style={{ border: "3px solid #fff", padding: "4px", borderRadius: "6px", backgroundColor: "#fff", flexShrink: 0 }}>
                <img src={getQRDataUrl(reservation.id)} alt="Parking QR" style={{ width: "90px", height: "90px", display: "block" }} />
              </div>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>
                <div>PLATE: <span style={{ color: "var(--text-primary)" }}>{reservation.vehicleNo}</span></div>
                <div>BAY: <span style={{ color: "var(--ksrtc-red)", fontWeight: "bold" }}>{reservation.bay}</span></div>
                <div>TYPE: {reservation.vehicleType === "2wheeler" ? "2-Wheeler Slot" : "4-Wheeler Slot"}</div>
                <div>HOURS: {reservation.duration} Hrs</div>
                <div style={{ fontSize: "12px", fontWeight: "bold", color: "var(--text-primary)" }}>PAID: ₹{reservation.cost}</div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button className="btn-secondary" style={{ flex: 1, height: "40px" }} onClick={() => setReservation(null)}>
                Book Another
              </button>
              <button className="btn-primary" style={{ flex: 1, height: "40px" }} onClick={() => setReservation(null)}>
                Back to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
