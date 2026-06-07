import React, { useState, useEffect } from "react";
import { Star, X, CheckCircle } from "lucide-react";

export default function JourneyFeedback({ ticket, onDismiss }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (rating === 0) return;

    // Save feedback to localStorage
    const feedbackEntry = {
      pnr: ticket.pnr,
      busNo: ticket.busName || "KSRTC Bus",
      avgRating: rating,
      comment: comment.trim() || "No comment",
      timestamp: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      route: `${ticket.origin} → ${ticket.destination}`
    };

    const existing = JSON.parse(localStorage.getItem("ksrtc_feedbackLog") || "[]");
    existing.unshift(feedbackEntry);
    localStorage.setItem("ksrtc_feedbackLog", JSON.stringify(existing.slice(0, 50)));

    // Mark this PNR as rated
    const ratedPNRs = JSON.parse(localStorage.getItem("ksrtc_rated_pnrs") || "[]");
    ratedPNRs.push(ticket.pnr);
    localStorage.setItem("ksrtc_rated_pnrs", JSON.stringify(ratedPNRs));

    setSubmitted(true);
    setTimeout(() => onDismiss(), 2000);
  };

  const starLabels = ["Terrible", "Poor", "Average", "Good", "Excellent"];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 300,
        backgroundColor: "rgba(0,0,0,0.75)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center"
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "430px",
          background: "var(--surface-1)",
          borderTopLeftRadius: "24px",
          borderTopRightRadius: "24px",
          padding: "24px 20px 36px",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
          border: "0.5px solid var(--border)",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          animation: "screenSlideIn 280ms cubic-bezier(0.4,0,0.2,1) forwards"
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h3 style={{ fontSize: "16px", fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>
              How was your journey?
            </h3>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: 4 }}>
              {ticket.origin} → {ticket.destination} · PNR {ticket.pnr}
            </p>
          </div>
          <button
            onClick={onDismiss}
            style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 4 }}
          >
            <X size={20} />
          </button>
        </div>

        {submitted ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "20px 0" }}>
            <CheckCircle size={48} color="var(--success)" />
            <p style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)" }}>
              Thank you for your feedback!
            </p>
            <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              Your review helps improve KSRTC services.
            </p>
          </div>
        ) : (
          <>
            {/* Star Rating */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <div style={{ display: "flex", gap: 8 }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(s)}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      padding: 4,
                      transition: "transform 150ms cubic-bezier(0.34,1.56,0.64,1)"
                    }}
                    onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.85)")}
                    onMouseUp={(e) => (e.currentTarget.style.transform = "")}
                  >
                    <Star
                      size={36}
                      fill={(hovered || rating) >= s ? "#FFD600" : "transparent"}
                      color={(hovered || rating) >= s ? "#FFD600" : "var(--border)"}
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
              {(hovered || rating) > 0 && (
                <p style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#FFD600",
                  margin: 0,
                  transition: "opacity 150ms ease"
                }}>
                  {starLabels[(hovered || rating) - 1]}
                </p>
              )}
            </div>

            {/* Comment box */}
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share your experience (optional)..."
              maxLength={200}
              style={{
                width: "100%",
                height: "80px",
                resize: "none",
                padding: "12px",
                fontSize: "13px",
                borderRadius: "12px",
                border: "0.5px solid var(--border)",
                background: "var(--surface-2)",
                color: "var(--text-primary)",
                fontFamily: "var(--font-body)"
              }}
            />

            {/* Submit */}
            <button
              className="btn-primary"
              onClick={handleSubmit}
              disabled={rating === 0}
              style={{ opacity: rating === 0 ? 0.4 : 1 }}
            >
              Submit Feedback
            </button>
            <button
              onClick={onDismiss}
              style={{
                background: "none", border: "none", color: "var(--text-muted)",
                fontSize: "12px", cursor: "pointer", textAlign: "center"
              }}
            >
              Skip for now
            </button>
          </>
        )}
      </div>
    </div>
  );
}
