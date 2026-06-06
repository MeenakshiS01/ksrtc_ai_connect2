const LOCAL_KUTTAN_INTELLIGENCE = [
  { keywords: ["fare", "ticket", "cost", "price", "rate", "നിരക്ക്", "കട്ടണം", "किराया"], response: "Fares are calculated per kilometer: Ordinary ₹0.55/km, Fast Passenger ₹0.80/km, Super Fast ₹0.95/km, and Gajaraj Sleeper ₹2.10/km. Dynamic Flexi fares add +20% on peak weekends or subtract -15% off-peak." },
  { keywords: ["concession", "student", "college", "school", "കൺസെഷൻ", "സലുകെ", "रियायत"], response: "Students can apply at concession.ksrtc.com. School students get 75% off, college students get 50% off, and BPL families get a 100% waiver on Ordinary buses." },
  { keywords: ["swift", "premium", "garuda", "gajaraj", "സ്വിഫ്റ്റ്", "गजরাজ"], response: "KSRTC SWIFT operates premium services like Gajaraj Sleeper, Minnal AC, and Garuda. They run on long-distance routes and will merge back into core KSRTC in 2031." },
  { keywords: ["sos", "safety", "emergency", "police", "അടിയന്തര", "உதவி", "सुरक्षा"], response: "If there is an emergency, press the red SOS button. It shares your DMS coordinates with the control desk, notifies local police, and sounds a distress buzzer." },
  { keywords: ["food", "order", "restaurant", "ഭക്ഷണം", "உணவு", "खाना"], response: "Use the Food tab to order from certified route partners. Orders lock out automatically when the bus comes within 5km of the restaurant." },
  { keywords: ["lost", "found", "bag", "items", "നഷ്ടപ്പെട്ടു", "தொலைந்த", "खोया"], response: "File a claim report in the Lost & Found section. Depot managers will audit the luggage logs and verify claims via conduct logs." }
];

const buildSystemPrompt = (lang = "EN") => {
  const base = `You are Kuttan, the KSRTC transit assistant. Answer directly and politely, focus only on bus services, fares, concessions, safety, route planning, ticket bookings, parking and lost-and-found help. Use Malayalam only when the user is clearly asking in Malayalam. Do not hallucinate false schedules or policies.`;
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
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GOOGLE_GEMINI_API_KEY}`;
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
