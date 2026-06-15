// Frontend API utility with error handling and retries

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://ksrtc-ai-connect.vercel.app";
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // ms

class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function fetchWithRetry(url, options = {}, retries = 0) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      }
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new ApiError(
        data.error || `API Error: ${response.status}`,
        response.status,
        data.details
      );
    }

    return await response.json();
  } catch (error) {
    // Retry on network errors or 5xx errors
    if (retries < MAX_RETRIES && (
      error instanceof TypeError || 
      error.status >= 500
    )) {
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (retries + 1)));
      return fetchWithRetry(url, options, retries + 1);
    }
    throw error;
  }
}

export const api = {
  // Bookings
  async getBookings() {
    return fetchWithRetry(`${API_BASE_URL}/api/bookings`);
  },

  async getBooking(pnr) {
    if (!pnr) throw new Error("PNR is required");
    return fetchWithRetry(`${API_BASE_URL}/api/bookings?pnr=${encodeURIComponent(pnr)}`);
  },

  async createBooking(data) {
    if (!data.pnr) throw new Error("PNR is required");
    return fetchWithRetry(`${API_BASE_URL}/api/bookings`, {
      method: "POST",
      body: JSON.stringify(data)
    });
  },

  // Tracking
  async trackBooking(pnr) {
    if (!pnr) throw new Error("PNR is required");
    return fetchWithRetry(`${API_BASE_URL}/api/track?pnr=${encodeURIComponent(pnr)}`);
  },

  // AI Assistant
  async chat(query, lang = "EN", thinkMode = false) {
    if (!query) throw new Error("Query is required");
    return fetchWithRetry(`${API_BASE_URL}/api/assistant`, {
      method: "POST",
      body: JSON.stringify({ query, lang, thinkMode })
    });
  },

  // ETA Prediction
  async predictETA(distanceKm, hour, dayOfWeek, busClass) {
    if (!distanceKm) throw new Error("Distance is required");
    return fetchWithRetry(`${API_BASE_URL}/api/predict-eta`, {
      method: "POST",
      body: JSON.stringify({ distanceKm, hour, dayOfWeek, busClass })
    });
  },

  // Payments
  async createPaymentOrder(amount, receiptId, phoneNumber) {
    if (!amount || !receiptId) throw new Error("Amount and receiptId are required");
    return fetchWithRetry(`${API_BASE_URL}/api/create-order`, {
      method: "POST",
      body: JSON.stringify({ amount, receiptId, phoneNumber })
    });
  },

  async verifyPayment(orderId, paymentId, signature) {
    if (!orderId || !paymentId || !signature) throw new Error("Missing payment details");
    return fetchWithRetry(`${API_BASE_URL}/api/verify-payment`, {
      method: "POST",
      body: JSON.stringify({ orderId, paymentId, signature })
    });
  },

  // Tickets
  async downloadTicket(ticketData) {
    const params = new URLSearchParams(ticketData);
    window.location.href = `${API_BASE_URL}/api/download-ticket?${params}`;
  },

  // Health
  async health() {
    return fetchWithRetry(`${API_BASE_URL}/api/health`);
  },

  // ML Service
  async trainModel() {
    return fetchWithRetry(`${API_BASE_URL}/api/train-model`, {
      method: "POST"
    });
  }
};

// Error handler hook
export function useApiError() {
  const handleError = (error) => {
    if (error instanceof ApiError) {
      if (error.status === 404) return "Not found";
      if (error.status === 400) return `Invalid request: ${error.details}`;
      if (error.status === 429) return "Too many requests. Please wait a moment.";
      if (error.status >= 500) return "Server error. Please try again later.";
      return error.message;
    }
    if (error instanceof TypeError) {
      return "Network error. Check your connection.";
    }
    return error.message || "An unexpected error occurred";
  };

  return { handleError };
}

// Status checker
export async function checkApiHealth() {
  try {
    const health = await api.health();
    return {
      ok: health.status === "healthy" || health.status === "degraded",
      status: health.status,
      services: health.services
    };
  } catch (error) {
    return {
      ok: false,
      status: "offline",
      error: error.message
    };
  }
}
