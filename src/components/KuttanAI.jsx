import { useState, useEffect, useRef } from "react";
import { Send, Mic, MicOff, Volume2, VolumeX, X } from "lucide-react";
import { useTranslation } from "../i18n";
import { formatTimeIST } from "../lib/time";
import { DEPOT_LIST } from "../data/depots";

const MOCK_KUTTAN_INTELLIGENCE = [
  { keywords: ["fare", "ticket", "cost", "price", "rate", "നിരക്ക്", "കട്ടണം", "किराया"], response: "Fares are calculated per kilometer: Ordinary ₹0.55/km, Fast Passenger ₹0.80/km, Super Fast ₹0.95/km, and Gajaraj Sleeper ₹2.10/km. Dynamic Flexi fares add +20% on peak weekends or subtract -15% off-peak." },
  { keywords: ["concession", "student", "college", "school", "കൺസെഷൻ", "സലുകെ", "रियायत"], response: "Students can apply at concession.ksrtc.com. School students get 75% off, college students get 50% off, and BPL families get a 100% waiver on Ordinary buses." },
  { keywords: ["swift", "premium", "garuda", "gajaraj", "സ്വിഫ്റ്റ്", "गजরাজ"], response: "KSRTC SWIFT operates premium services like Gajaraj Sleeper, Minnal AC, and Garuda. They run on long-distance routes and will merge back into core KSRTC in 2031." },
  { keywords: ["sos", "safety", "emergency", "police", "അടിയന്തര", "உதவி", "सुरक्षा"], response: "If there is an emergency, press the red SOS button. It shares your DMS coordinates with the control desk, notifies local police, and sounds a distress buzzer." },
  { keywords: ["food", "order", "restaurant", "ഭക്ഷണം", "உணவு", "खाना"], response: "Use the Food tab to order from certified route partners. Orders lock out automatically when the bus comes within 5km of the restaurant." },
  { keywords: ["lost", "found", "bag", "items", "നഷ്ടപ്പെട്ടു", "தொலைந்த", "खोया"], response: "File a claim report in the Lost & Found section. Depot managers will audit the luggage logs and verify claims via conduct logs." },
  { keywords: ["timetable", "schedule", "timing", "time table", "when", "ഷെഡ്യൂൾ", "समय सारणी"], response: "KSRTC buses run from 4:00 AM to midnight across Kerala. Use the Journey Planner tab to search buses by origin, destination, and departure time. Gajaraj overnight sleepers depart between 9 PM and 11 PM." },
  { keywords: ["luggage", "baggage", "weight", "bag limit", "ലഗേജ്", "बैगेज"], response: "Each passenger may carry up to 15kg of luggage free of charge on Ordinary/Fast services. Excess luggage above 15kg is charged ₹2/kg. Gajaraj sleepers allow 20kg free. Bicycles require special depot permits." },
  { keywords: ["senior", "elderly", "old age", "aged", "pensioner", "മുതിർന്ന", "वरिष्ठ"], response: "Senior citizens (60+ years) receive a 25% fare concession on all KSRTC classes. Disabled veterans and freedom fighters get 100% waivers. Carry valid government ID proof." },
  { keywords: ["cancel", "refund", "cancellation", "return", "റദ്ദ്", "रद्द"], response: "Online bookings cancelled more than 24 hours before departure receive 90% refund. Cancellations 6–24 hours before get 50% refund. Under 6 hours or no-shows are non-refundable." },
  { keywords: ["pass", "monthly pass", "weekly", "season ticket", "പാസ്", "पास"], response: "KSRTC monthly passes are available at any major depot. Renewal can be done at depot counters or via authorized agents. Digital passes are being rolled out in 2025." },
  { keywords: ["pink", "women seat", "ladies seat", "female", "women", "girl", "lady", "pink seat", "സ്ത്രീ", "महिला"], response: "Seats 5, 6, 9, 10, 13, 14 on all buses are reserved as Pink Seats for female passengers. Late-night services (10 PM–6 AM) allow women to request drops outside designated stops. KSRTC Women Safety: 9447071021." }
];

const QUICK_SUGGESTIONS = [
  { label: "💰 Check Fare", query: "What is the fare for ordinary bus?" },
  { label: "🚌 Track Bus", query: "How do I track my bus live?" },
  { label: "🎟 Book Ticket", query: "How do I book a ticket?" },
  { label: "📦 Luggage Limit", query: "What is the luggage limit?" },
  { label: "🎓 Concession", query: "How to get student concession?" },
  { label: "❌ Cancel Ticket", query: "What is the cancellation policy?" }
];

export default function KuttanAI({ onClose, setActiveTab, setActiveMorePanel }) {
  const { t, lang } = useTranslation();
  const [messages, setMessages] = useState([
    { sender: "bot", text: "Namaskaram! I am Kuttan, your KSRTC virtual transit assistant. How can I help you today?", timestamp: formatTimeIST(new Date()) }
  ]);
  const [inputText, setInputText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [thinkMode, setThinkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Web Speech API - Speech Recognition Setup
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      
      // Determine language code based on i18n
      let langCode = "en-IN";
      if (lang === "ML") langCode = "ml-IN";
      else if (lang === "TA") langCode = "ta-IN";
      else if (lang === "HI") langCode = "hi-IN";
      
      rec.lang = langCode;

      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setInputText(transcript);
        setIsListening(false);
      };

      rec.onerror = () => {
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, [lang]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleVoiceToggle = () => {
    if (!recognitionRef.current) {
      alert("Voice recognition is not supported on this browser version.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsListening(true);
      recognitionRef.current.start();
    }
  };

  // Speaks output text in localized voice using SpeechSynthesis
  const speakText = (text) => {
    if (!voiceEnabled || !window.speechSynthesis) return;
    
    // Stop any running speech
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Attempt localized accent configuration
    let langCode = "en-IN";
    if (lang === "ML") langCode = "ml-IN";
    else if (lang === "TA") langCode = "ta-IN";
    else if (lang === "HI") langCode = "hi-IN";
    utterance.lang = langCode;

    window.speechSynthesis.speak(utterance);
  };

  const fallbackLocalResponse = (query) => {
    const textLower = query.toLowerCase();
    let response = "I can help you with KSRTC schedules, fare calculations, concessions, food orders, or SOS safety protocols. Could you please specify your request?";
    for (const rule of MOCK_KUTTAN_INTELLIGENCE) {
      if (rule.keywords.some(kw => textLower.includes(kw))) {
        response = rule.response;
        break;
      }
    }
    return response;
  };

  const callAssistant = async (query) => {
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, lang, thinkMode })
      });
      if (!response.ok) throw new Error("Assistant API failed");
      const data = await response.json();
      return data?.botResponse || null;
    } catch (error) {
      console.warn("Assistant backend error", error);
      return null;
    }
  };

  const callPredictETA = async (query) => {
    try {
      const distMatch = query.match(/(\d+(?:\.\d+)?)\s*km/i);
      const hourMatch = query.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
      const busClassMatch = query.match(/(gajaraj|super fast|super|deluxe|fast passenger|ordinary|swift|air)/i);

      const distanceKm = distMatch ? Number(distMatch[1]) : 120;
      let hour = new Date().getHours();
      if (hourMatch) {
        hour = Number(hourMatch[1]);
        if (/pm/i.test(hourMatch[3]) && hour < 12) hour += 12;
        if (/am/i.test(hourMatch[3]) && hour === 12) hour = 0;
      }

      const dayOfWeek = new Date().getDay();
      const busClass = busClassMatch ? busClassMatch[1] : "standard";

      const response = await fetch("/api/predict-eta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ distanceKm, hour, dayOfWeek, busClass })
      });
      if (!response.ok) throw new Error("ETA API failed");
      return await response.json();
    } catch (error) {
      console.warn("ETA backend error", error);
      return null;
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const query = inputText;
    const userMsg = { sender: "user", text: query, timestamp: formatTimeIST(new Date()) };
    setMessages(prev => [...prev, userMsg]);
    setInputText("");
    setLoading(true);

    let matchedResponse = await callAssistant(query);
    if (!matchedResponse) {
      matchedResponse = fallbackLocalResponse(query);
    }

    if (thinkMode) {
      matchedResponse = `💭 [Thinking: analyzing KSRTC routes and safety policies...]\n\n${matchedResponse}`;
    }

    const queryLower = query.toLowerCase();
    let actionFeedback = "";

    if (/(eta|arrival|estimate|how long|travel time)/i.test(query)) {
      const etaData = await callPredictETA(query);
      if (etaData) {
        const pct = Math.round((etaData.confidence || 0.82) * 100);
        const confColor = pct >= 85 ? "🟢" : pct >= 70 ? "🟡" : "🔴";
        const rangeText = etaData.confidenceRange
          ? ` (${etaData.confidenceRange.low}–${etaData.confidenceRange.high} min range)`
          : "";
        actionFeedback += `\n\n🧠 KSRTC ML Prediction: ~${etaData.predictedDurationMin} min${rangeText}, arriving around ${etaData.predictedArrival}. ${confColor} Confidence: ${pct}%`;
      }
    }

    if (queryLower.includes("ticket") || queryLower.includes("booking") || queryLower.includes("ടിക്കറ്റ്") || queryLower.includes("ബൂക്കിങ്") || queryLower.includes("टिकट")) {
      if (setActiveTab) {
        actionFeedback += "\n\n🤖 *AI Action:* Navigating to **My Bookings**...";
        setTimeout(() => {
          setActiveTab("tickets");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("track") || queryLower.includes("live") || queryLower.includes("ട്രാക്ക്") || queryLower.includes("ലൈവ്") || queryLower.includes("ट्रैक")) {
      if (setActiveTab) {
        actionFeedback += "\n\n🤖 *AI Action:* Navigating to **Live GPS Tracker**...";
        setTimeout(() => {
          setActiveTab("track");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("food") || queryLower.includes("order") || queryLower.includes("ഭക്ഷണം") || queryLower.includes("restaurant") || queryLower.includes("खाना")) {
      if (setActiveTab) {
        actionFeedback += "\n\n🤖 *AI Action:* Navigating to **Food Delivery**...";
        setTimeout(() => {
          setActiveTab("food");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("concession") || queryLower.includes("student") || queryLower.includes("സ്കൂൾ") || queryLower.includes("കൺസെഷൻ")) {
      if (setActiveTab && setActiveMorePanel) {
        actionFeedback += "\n\n🤖 *AI Action:* Opening **Student Digital Concession Portal**...";
        setTimeout(() => {
          setActiveTab("more");
          setActiveMorePanel("concession");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("depot") || queryLower.includes("station") || queryLower.includes("ഡെപ്പോ") || queryLower.includes("ഡിപ്പോ")) {
      if (setActiveTab && setActiveMorePanel) {
        actionFeedback += "\n\n🤖 *AI Action:* Opening **Depot Finder & Help Desk**...";
        setTimeout(() => {
          setActiveTab("more");
          setActiveMorePanel("depot");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("lost") || queryLower.includes("found") || queryLower.includes("നഷ്ടപ്പെട്ടു")) {
      if (setActiveTab && setActiveMorePanel) {
        actionFeedback += "\n\n🤖 *AI Action:* Opening **Lost & Found Claims Portal**...";
        setTimeout(() => {
          setActiveTab("more");
          setActiveMorePanel("lost");
          onClose && onClose();
        }, 1500);
      }
    } else if (queryLower.includes("parking") || queryLower.includes("car") || queryLower.includes("വാഹനം")) {
      if (setActiveTab && setActiveMorePanel) {
        actionFeedback += "\n\n🤖 *AI Action:* Opening **Station Parking Reservation Portal**...";
        setTimeout(() => {
          setActiveTab("more");
          setActiveMorePanel("parking");
          onClose && onClose();
        }, 1500);
      }
    } else {
      let foundOrigin = null;
      let foundDest = null;

      DEPOT_LIST.forEach((depot) => {
        const depNameLower = depot.name.toLowerCase();
        let idx = queryLower.indexOf(depNameLower);
        if (idx === -1) idx = queryLower.indexOf(depot.nameMl);
        if (idx !== -1) {
          depot.queryIndex = idx;
        } else {
          depot.queryIndex = undefined;
        }
      });

      const matchedDepots = DEPOT_LIST.filter(d => d.queryIndex !== undefined)
        .sort((a, b) => a.queryIndex - b.queryIndex);

      if (matchedDepots.length >= 2) {
        foundOrigin = matchedDepots[0];
        foundDest = matchedDepots[1];
      }

      const kochiIndex = queryLower.indexOf("kochi");
      const tvmIndex = queryLower.indexOf("tvm");
      if (kochiIndex !== -1 && tvmIndex !== -1) {
        if (kochiIndex < tvmIndex) {
          foundOrigin = DEPOT_LIST.find(d => d.id === "ernakulam");
          foundDest = DEPOT_LIST.find(d => d.id === "tvm_central");
        } else {
          foundOrigin = DEPOT_LIST.find(d => d.id === "tvm_central");
          foundDest = DEPOT_LIST.find(d => d.id === "ernakulam");
        }
      } else if (queryLower.includes("kozhikode") && queryLower.includes("kalpetta")) {
        foundOrigin = DEPOT_LIST.find(d => d.id === "kozhikode");
        foundDest = DEPOT_LIST.find(d => d.id === "kalpetta");
      }

      if (foundOrigin && foundDest) {
        localStorage.setItem("ksrtc_nlp_prefill", JSON.stringify({
          origin: foundOrigin.name,
          destination: foundDest.name,
          autoSearch: true
        }));
        
        actionFeedback += `\n\n🤖 *AI Action:* Prefilled route **${foundOrigin.name} &rarr; ${foundDest.name}** and opening Journey Planner...`;
        
        if (setActiveTab) {
          setTimeout(() => {
            setActiveTab("home");
            onClose && onClose();
          }, 2500);
        }
      }
    }

    matchedResponse += actionFeedback;

    const botMsg = { sender: "bot", text: matchedResponse, timestamp: new Date().toLocaleTimeString() };
    setMessages(prev => [...prev, botMsg]);
    speakText(matchedResponse);
    setLoading(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", backgroundColor: "var(--surface-1)", color: "var(--text-primary)" }}>
      
      {/* Drawer Header */}
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "16px",
        borderBottom: "1px solid var(--border)",
        backgroundColor: "var(--surface-1)",
        zIndex: 10
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {/* Close button calling onClose */}
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-secondary)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            <X size={20} />
          </button>

          {/* Avatar (40px, red bg, white "K") */}
          <div style={{
            width: "40px",
            height: "40px",
            borderRadius: "50%",
            backgroundColor: "var(--ksrtc-red)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFFFFF",
            fontFamily: "var(--font-display)",
            fontSize: "20px",
            fontWeight: "700"
          }}>
            K
          </div>

          <div>
            <h3 style={{ fontSize: "14px", fontWeight: "700", margin: 0, display: "flex", alignItems: "center", gap: "6px" }}>
              {t("kuttan_ai")}
              <span style={{ width: "6px", height: "6px", backgroundColor: "var(--success)", borderRadius: "50%", display: "inline-block" }}></span>
            </h3>
            <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Transit Intelligence Bot</span>
          </div>
        </div>

        {/* Right controls: Mode toggle pill & voice speaker toggle */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {/* Mode toggle pill ("⚡ Fast" / "🧠 Think") */}
          <div style={{
            display: "flex",
            backgroundColor: "var(--surface-2)",
            borderRadius: "20px",
            padding: "2px",
            border: "0.5px solid var(--border)",
            fontSize: "11px"
          }}>
            <button
              onClick={() => setThinkMode(false)}
              style={{
                border: "none",
                background: !thinkMode ? "var(--ksrtc-red)" : "none",
                color: !thinkMode ? "#FFFFFF" : "var(--text-secondary)",
                padding: "4px 8px",
                borderRadius: "15px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "10px",
                transition: "all 120ms ease"
              }}
            >
              ⚡ Fast
            </button>
            <button
              onClick={() => setThinkMode(true)}
              style={{
                border: "none",
                background: thinkMode ? "var(--ksrtc-red)" : "none",
                color: thinkMode ? "#FFFFFF" : "var(--text-secondary)",
                padding: "4px 8px",
                borderRadius: "15px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "10px",
                transition: "all 120ms ease"
              }}
            >
              🧠 Think
            </button>
          </div>

          {/* Voice Speaker button */}
          <button
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            style={{
              background: "none",
              border: "none",
              color: voiceEnabled ? "var(--ksrtc-red)" : "var(--text-muted)",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center"
            }}
          >
            {voiceEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>

        </div>
      </div>

      {/* Message List */}
      <div style={{
        flex: 1,
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        padding: "16px",
        backgroundColor: "var(--page-bg)"
      }}>
        {messages.map((m, idx) => {
          const isBot = m.sender === "bot";
          return (
            <div
              key={idx}
              style={{
                alignSelf: isBot ? "flex-start" : "flex-end",
                maxWidth: "80%",
                backgroundColor: isBot ? "var(--surface-2)" : "var(--ksrtc-red)",
                border: isBot ? "1px solid var(--border)" : "none",
                color: isBot ? "var(--text-primary)" : "#FFFFFF",
                borderRadius: isBot ? "12px 12px 12px 2px" : "12px 12px 2px 12px",
                padding: "10px 14px",
                fontSize: "13px",
                lineHeight: "1.4"
              }}
            >
              <div style={{
                fontWeight: "bold",
                fontSize: "9px",
                color: isBot ? "var(--ksrtc-red)" : "rgba(255,255,255,0.8)",
                display: "flex",
                alignItems: "center",
                gap: 4,
                marginBottom: 4
              }}>
                {isBot ? "KUTTAN AI" : "PASSENGER"}
              </div>
              <div style={{ whiteSpace: "pre-line" }}>{m.text}</div>
              <div style={{ textAlign: "right", fontSize: "8px", color: isBot ? "var(--text-muted)" : "rgba(255,255,255,0.7)", marginTop: 4 }}>
                {m.timestamp}
              </div>
            </div>
          );
        })}
        {loading && (
          <div style={{
            alignSelf: "flex-start",
            backgroundColor: "var(--surface-2)",
            border: "1px solid var(--border)",
            borderRadius: "12px 12px 12px 2px",
            padding: "10px 14px",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "8px"
          }}>
            <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Kuttan is thinking...</span>
            <span style={{ display: "inline-block", width: "12px", height: "12px", border: "1.5px solid var(--text-muted)", borderTopColor: "var(--ksrtc-red)", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Suggestion Chips */}
      {messages.length <= 2 && (
        <div style={{
          display: "flex",
          gap: "6px",
          padding: "8px 16px 0",
          overflowX: "auto",
          flexShrink: 0,
          backgroundColor: "var(--surface-1)",
          borderTop: "1px solid var(--border)"
        }}>
          {QUICK_SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setInputText(s.query)}
              style={{
                whiteSpace: "nowrap",
                background: "var(--surface-2)",
                border: "0.5px solid var(--border)",
                color: "var(--text-secondary)",
                fontSize: "11px",
                padding: "5px 10px",
                borderRadius: "100px",
                cursor: "pointer",
                flexShrink: 0,
                transition: "background 150ms ease"
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* Message Input Form */}
      <form onSubmit={handleSendMessage} style={{
        display: "flex",
        gap: "8px",
        padding: "10px 16px",
        borderTop: messages.length <= 2 ? "none" : "1px solid var(--border)",
        backgroundColor: "var(--surface-1)",
        alignItems: "center"
      }}>
        {/* Mic toggle */}
        <button
          type="button"
          onClick={handleVoiceToggle}
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "50%",
            backgroundColor: isListening ? "var(--ksrtc-red)" : "var(--surface-2)",
            border: "1px solid var(--border)",
            color: isListening ? "#FFFFFF" : "var(--text-secondary)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0
          }}
          className={isListening ? "pulse-red-dot" : ""}
        >
          {isListening ? <MicOff size={18} /> : <Mic size={18} />}
        </button>

        {/* Text Input */}
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isListening ? "Listening voice..." : "Ask Kuttan schedules..."}
          style={{
            flex: 1,
            borderRadius: "var(--radius-pill)",
            height: "44px",
            padding: "0 16px",
            fontSize: "13px"
          }}
        />

        {/* Send Button */}
        <button
          type="submit"
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "50%",
            backgroundColor: "var(--ksrtc-red)",
            border: "none",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0
          }}
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
