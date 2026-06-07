const LOCAL_KUTTAN_INTELLIGENCE = [
  { keywords: ["fare", "ticket", "cost", "price", "rate", "നിരക്ക്", "കട്ടണം", "किराया"], response: "Fares are calculated per kilometer: Ordinary ₹1.00/km (Min ₹10), Fast Passenger ₹1.10/km (Min ₹15), Super Fast ₹1.20/km (Min ₹22), and Gajaraj Sleeper ₹2.50/km. Dynamic Flexi fares add +20% on peak weekends or subtract -15% off-peak." },
  { keywords: ["stop", "halt", "distance", "type", "category", "സ്റ്റോപ്പ്", "നിർത്തുക"], response: "Ordinary buses stop at all designated bus shelters. Fast Passengers stop only at major junctions and towns. Super Fast, Minnal, and SWIFT services have limited stops (mainly main KSRTC depots). Premium buses may require a minimum travel distance to book." },
  { keywords: ["concession", "student", "college", "school", "കൺസെഷൻ", "സലുകെ", "रियायत"], response: "Students can apply at concession.ksrtc.com. School students get 75% off, college students get 50% off, and BPL families get a 100% waiver on Ordinary buses." },
  { keywords: ["swift", "premium", "garuda", "gajaraj", "സ്വിഫ്റ്റ്", "गजরাজ"], response: "KSRTC SWIFT operates premium services like Gajaraj Sleeper, Minnal AC, and Garuda. They run on long-distance routes and will merge back into core KSRTC in 2031." },
  { keywords: ["sos", "safety", "emergency", "police", "അടിയന്തര", "உதவி", "सुरक्षा"], response: "If there is an emergency, press the red SOS button. It shares your DMS coordinates with the control desk, notifies local police, and sounds a distress buzzer." },
  { keywords: ["food", "order", "restaurant", "ഭക്ഷണം", "உணவு", "खाना"], response: "Use the Food tab to order from certified route partners. Orders lock out automatically when the bus comes within 5km of the restaurant." },
  { keywords: ["lost", "found", "bag", "items", "നഷ്ടപ്പെട്ടു", "தொலைந்த", "खोया"], response: "File a claim report in the Lost & Found section. Depot managers will audit the luggage logs and verify claims via conduct logs." },
  { keywords: ["timetable", "schedule", "timing", "time table", "when", "ഷെഡ്യൂൾ", "समय सारणी"], response: "KSRTC buses run from 4:00 AM to midnight across Kerala. Use the Journey Planner tab to search buses by origin, destination, and departure time. Gajaraj overnight sleepers depart between 9 PM and 11 PM." },
  { keywords: ["luggage", "baggage", "weight", "bag limit", "ലഗേജ്", "बैगेज"], response: "Each passenger may carry up to 15kg of luggage free of charge on Ordinary/Fast services. Excess luggage above 15kg is charged ₹2/kg. Gajaraj sleepers allow 20kg free with underseat storage. Large items like bicycles require special permits from the depot." },
  { keywords: ["senior", "elderly", "old age", "aged", "pensioner", "മുതിർന്ന", "वरिष्ठ"], response: "Senior citizens (60+ years) receive a 25% fare concession on all KSRTC bus classes. Disabled veterans and freedom fighters get full 100% waivers. Please carry valid government ID proof when availing these concessions." },
  { keywords: ["cancel", "refund", "cancellation", "return", "റദ്ദ്", "रद्द"], response: "Online bookings cancelled more than 24 hours before departure receive 90% refund. Cancellations 6–24 hours before get 50% refund. Cancellations under 6 hours or no-shows are non-refundable. Visit the My Tickets tab and use the cancel option." },
  { keywords: ["pass", "monthly pass", "weekly", "season ticket", "പാസ്", "पास"], response: "KSRTC monthly passes are available at any major depot. Monthly passes for specific routes cost ₹0.45/km × average daily distance × 25 days. Renewal can be done at depot counters or via authorized agents. Digital passes are being rolled out in 2025." },
  { keywords: ["pink", "women seat", "ladies seat", "female", "women", "girl", "lady", "pink seat", "സ്ത്രീ", "महिला"], response: "Seats 5, 6, 9, 10, 13, 14 on all buses are reserved as Pink Seats for female passengers. Late-night services (10 PM–6 AM) allow women to request drop-offs outside designated stops. The KSRTC Women Safety helpline is 9447071021." }
];

const buildSystemPrompt = (lang = "EN") => {
  const base = `You are Kuttan, the KSRTC transit assistant. Answer directly and politely, focus only on bus services, fares (Ordinary: ₹1.00/km, Fast: ₹1.10/km, Super Fast: ₹1.20/km), stops/distances (Ordinary stops everywhere, Premium/Minnal only at main depots), concessions, safety, route planning, ticket bookings, parking and lost-and-found help. Use Malayalam only when the user is clearly asking in Malayalam. Do not hallucinate false schedules or policies.`;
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
      console.warn(`OpenAI request failed with status ${response.status}:`, errorText);
      return null;
    }

    const result = await response.json();
    const message = result?.choices?.[0]?.message?.content;
    return typeof message === "string" ? message.trim() : null;
  } catch (error) {
    console.warn("OpenAI request failed", error);
    return null;
  }
};

const callGemini = async (query, lang) => {
  if (!process.env.GOOGLE_GEMINI_API_KEY) return null;
  try {
    // Changed model from gemini-2.5-flash (which doesn't exist yet) to gemini-1.5-flash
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
      console.warn(`Gemini request failed with status ${response.status}:`, errorText);
      return null;
    }

    const result = await response.json();
    const message = result?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof message === "string" ? message.trim() : null;
  } catch (error) {
    console.warn("Gemini request failed", error);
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
    source = "openai";
  }

  if (!botResponse && process.env.GOOGLE_GEMINI_API_KEY) {
    botResponse = await callGemini(normalizedQuery, lang);
    source = "gemini";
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
