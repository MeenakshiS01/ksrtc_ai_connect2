// Serverless-safe AI helper
const LOCAL_KUTTAN_INTELLIGENCE = [
  { keywords: ["fare", "ticket", "cost", "price", "rate", "നിരക്ക്", "കട്ടണം", "किराया"], response: "Fares are calculated per kilometer: Ordinary ₹1.00/km (Min ₹10), Fast Passenger ₹1.10/km (Min ₹15), Super Fast ₹1.20/km (Min ₹22), and Gajaraj Sleeper ₹2.50/km. Dynamic Flexi fares add +20% on peak weekends or subtract -15% off-peak." },
  { keywords: ["stop", "halt", "distance", "type", "category", "സ്റ്റോപ്പ്", "നിർത്തുക"], response: "Ordinary buses stop at all designated bus shelters. Fast Passengers stop only at major junctions and towns. Super Fast, Minnal, and SWIFT services have limited stops (mainly main KSRTC depots)." },
  { keywords: ["concession", "student", "college", "school", "കൺസെഷൻ", "സലുകെ", "रियायत"], response: "Students can apply at concession.ksrtc.com. School students get 75% off, college students get 50% off, and BPL families get 100% waiver on Ordinary buses." },
  { keywords: ["swift", "premium", "garuda", "gajaraj", "സ്വിഫ്റ്റ്", "गजरાज"], response: "KSRTC SWIFT operates premium services like Gajaraj Sleeper, Minnal AC, and Garuda on long-distance routes." },
  { keywords: ["sos", "safety", "emergency", "police", "അടിയന്തര", "உதவி", "सुरक्षा"], response: "Press the red SOS button for emergencies. It shares DMS coordinates with control desk, notifies local police, and sounds a distress buzzer." },
  { keywords: ["food", "order", "restaurant", "ഭക്ഷണം", "உணவு", "खाना"], response: "Use the Food tab to order from certified route partners. Orders lock out automatically when the bus comes within 5km of the restaurant." },
  { keywords: ["lost", "found", "bag", "items", "നഷ്ടപ്പെട്ടു", "தொலைந்த", "खोया"], response: "File a claim report in the Lost & Found section. Depot managers will audit the luggage logs and verify claims via conduct logs." },
  { keywords: ["timetable", "schedule", "timing", "time table", "when", "ഷെഡ്യൂൾ", "समय सारणी"], response: "KSRTC buses run from 4:00 AM to midnight across Kerala. Use Journey Planner to search by origin, destination, and departure time." },
  { keywords: ["luggage", "baggage", "weight", "bag limit", "ലഗേജ്", "बैगेज"], response: "Each passenger carries up to 15kg free on Ordinary/Fast services. Excess luggage: ₹2/kg. Gajaraj allows 20kg free." },
  { keywords: ["senior", "elderly", "old age", "aged", "pensioner", "മുതിർന്ന", "वरिष्ठ"], response: "Senior citizens (60+) get 25% fare concession. Disabled veterans and freedom fighters get 100% waivers. Carry valid government ID proof." },
  { keywords: ["cancel", "refund", "cancellation", "return", "റദ്ദ്", "रद्द"], response: "Cancellations >24h before: 90% refund. 6-24h: 50% refund. <6h or no-show: non-refundable. Use My Tickets tab to cancel." },
  { keywords: ["pass", "monthly pass", "weekly", "season ticket", "പാസ്", "पास"], response: "Monthly passes available at major depots. Cost: ₹0.45/km × avg daily distance × 25 days. Digital passes rolling out in 2025." },
  { keywords: ["pink", "women seat", "ladies seat", "female", "women", "girl", "lady", "സ്ത്രീ", "महिला"], response: "Seats 5,6,9,10,13,14 are Pink Seats for females. Late-night (10PM-6AM) allows drop-off outside stops. Women Safety helpline: 9447071021." }
];

const buildSystemPrompt = (lang = "EN") => {
  const base = `You are Kuttan, the KSRTC transit assistant. Answer directly about bus services, fares (Ordinary: ₹1.00/km, Fast: ₹1.10/km, Super Fast: ₹1.20/km), stops, concessions, safety, route planning, bookings, parking and lost-and-found. Do not hallucinate false schedules or policies.`;
  switch (lang) {
    case "ML": return `${base} Reply in Malayalam when possible.`;
    case "TA": return `${base} Reply in Tamil when possible.`;
    case "HI": return `${base} Reply in Hindi when possible.`;
    default: return base;
  }
};

const buildLocalResponse = (query) => {
  const textLower = query.toLowerCase();
  for (const rule of LOCAL_KUTTAN_INTELLIGENCE) {
    if (rule.keywords.some(kw => textLower.includes(kw))) {
      return rule.response;
    }
  }
  return "I can help you with KSRTC schedules, fare calculations, concessions, food orders, or SOS safety protocols. Please specify your route or service request.";
};

const callOpenAI = async (query, lang) => {
  if (!process.env.OPENAI_API_KEY) return null;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: buildSystemPrompt(lang) },
          { role: "user", content: query }
        ],
        max_tokens: 300,
        temperature: 0.6
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`OpenAI failed (${response.status}):`, errorText.slice(0, 100));
      return null;
    }

    const result = await response.json();
    const message = result?.choices?.[0]?.message?.content;
    return typeof message === "string" ? message.trim() : null;
  } catch (error) {
    console.warn("OpenAI error:", error.message);
    return null;
  }
};

const callGemini = async (query, lang) => {
  if (!process.env.GOOGLE_GEMINI_API_KEY) return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GOOGLE_GEMINI_API_KEY}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: query }] }],
        systemInstruction: { parts: [{ text: buildSystemPrompt(lang) }] },
        temperature: 0.6
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`Gemini failed (${response.status}):`, errorText.slice(0, 100));
      return null;
    }

    const result = await response.json();
    const message = result?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof message === "string" ? message.trim() : null;
  } catch (error) {
    console.warn("Gemini error:", error.message);
    return null;
  }
};

export async function getAIResponse({ query, lang = "EN", thinkMode = false }) {
  if (!query || typeof query !== "string") {
    return { botResponse: "I need a question to answer.", source: "local" };
  }

  const normalizedQuery = query.trim();
  let botResponse = null;
  let source = "local";

  if (process.env.OPENAI_API_KEY) {
    botResponse = await callOpenAI(normalizedQuery, lang);
    if (botResponse) source = "openai";
  }

  if (!botResponse && process.env.GOOGLE_GEMINI_API_KEY) {
    botResponse = await callGemini(normalizedQuery, lang);
    if (botResponse) source = "gemini";
  }

  if (!botResponse) {
    botResponse = buildLocalResponse(normalizedQuery);
    source = "local";
  }

  if (thinkMode) {
    botResponse = `💭 [Thinking: analyzing KSRTC routes and safety policies...]\n\n${botResponse}`;
  }

  return { botResponse, source };
}
