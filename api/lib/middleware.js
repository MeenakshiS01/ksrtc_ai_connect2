// Serverless middleware utilities
const requestCounts = new Map();
const ipBlocklist = new Set();

// Cleanup old request counts every minute
setInterval(() => {
  const now = Date.now();
  for (const [ip, { count, timestamp }] of requestCounts.entries()) {
    if (now - timestamp > 60000) {
      requestCounts.delete(ip);
    }
  }
}, 60000);

export function corsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
}

export function handleOptions(req, res) {
  if (req.method === "OPTIONS") {
    corsHeaders(res);
    res.status(200).end();
    return true;
  }
  return false;
}

export function rateLimitIP(req, res) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() 
    || req.ip 
    || req.socket?.remoteAddress 
    || "unknown";

  if (ipBlocklist.has(ip)) {
    res.status(429).json({ error: "Too many requests. Please try again later." });
    return false;
  }

  const now = Date.now();
  const current = requestCounts.get(ip) || { count: 0, timestamp: now };

  if (now - current.timestamp > 60000) {
    requestCounts.set(ip, { count: 1, timestamp: now });
    return true;
  }

  current.count++;
  if (current.count > 120) {
    ipBlocklist.add(ip);
    setTimeout(() => ipBlocklist.delete(ip), 60000);
    res.status(429).json({ error: "Rate limit exceeded" });
    return false;
  }

  requestCounts.set(ip, current);
  return true;
}

export function handleError(res, error, message, statusCode = 500) {
  console.error(`[Error] ${message}:`, error.message);
  res.status(statusCode).json({
    error: message,
    details: process.env.NODE_ENV === "development" ? error.message : undefined
  });
}

export function validateInput(data, requiredFields) {
  const errors = [];
  for (const field of requiredFields) {
    if (!data[field]) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  return errors.length > 0 ? errors : null;
}
