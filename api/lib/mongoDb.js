// Serverless-safe MongoDB connection with pooling and fallback
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fallbackFile = "/tmp/bookings.json";

// Connection pool (reused across warm container invocations)
let mongoClient = null;
let db = null;
let bookingsCollection = null;
let isConnecting = false;

const getMongoDb = async () => {
  const mongoUri = process.env.MONGODB_URI;
  
  if (!mongoUri) {
    return null;
  }

  // Return existing connection if available
  if (db) {
    return db;
  }

  // Prevent multiple simultaneous connection attempts
  if (isConnecting) {
    let attempts = 0;
    while (!db && attempts < 50) {
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }
    return db;
  }

  isConnecting = true;
  try {
    // Lazy-load MongoClient only when needed
    const { MongoClient } = await import("mongodb");
    
    mongoClient = new MongoClient(mongoUri, {
      connectTimeoutMS: 5000,
      serverSelectionTimeoutMS: 5000,
      maxPoolSize: 5,
      minPoolSize: 1,
    });

    await mongoClient.connect();
    db = mongoClient.db("ksrtc");
    bookingsCollection = db.collection("bookings");
    
    // Create index for fast lookups
    await bookingsCollection.createIndex({ pnr: 1 }, { unique: false });
    
    console.log("✅ MongoDB connected");
    return db;
  } catch (error) {
    console.error("❌ MongoDB connection failed:", error.message);
    mongoClient = null;
    db = null;
    bookingsCollection = null;
    return null;
  } finally {
    isConnecting = false;
  }
};

const ensureFallbackStore = async () => {
  try {
    const dir = path.dirname(fallbackFile);
    await fs.mkdir(dir, { recursive: true });
    try {
      await fs.access(fallbackFile);
    } catch {
      await fs.writeFile(fallbackFile, "[]", "utf8");
    }
  } catch (error) {
    console.error("Failed to ensure fallback store:", error.message);
  }
};

export const readBookings = async () => {
  try {
    // Try MongoDB first
    const activeDb = await getMongoDb();
    if (activeDb && bookingsCollection) {
      try {
        const docs = await bookingsCollection.find({}).sort({ storedAt: -1 }).limit(1000).toArray();
        return docs;
      } catch (error) {
        console.warn("MongoDB read failed, using fallback:", error.message);
      }
    }

    // Fallback to file
    await ensureFallbackStore();
    try {
      const raw = await fs.readFile(fallbackFile, "utf8");
      return JSON.parse(raw || "[]");
    } catch {
      return [];
    }
  } catch (error) {
    console.error("readBookings error:", error);
    return [];
  }
};

export const addBooking = async (booking) => {
  const cleanedBooking = {
    ...booking,
    storedAt: new Date().toISOString(),
  };

  try {
    // Try MongoDB first
    const activeDb = await getMongoDb();
    if (activeDb && bookingsCollection) {
      try {
        const { _id, ...docWithoutId } = cleanedBooking;
        await bookingsCollection.updateOne(
          { pnr: cleanedBooking.pnr },
          { $set: docWithoutId },
          { upsert: true }
        );
        return cleanedBooking;
      } catch (error) {
        console.warn("MongoDB write failed, using fallback:", error.message);
      }
    }

    // Fallback to file
    await ensureFallbackStore();
    const bookings = await readBookings();
    const filtered = bookings.filter((item) => item.pnr !== cleanedBooking.pnr);
    filtered.unshift(cleanedBooking);
    await fs.writeFile(fallbackFile, JSON.stringify(filtered, null, 2), "utf8");
    return cleanedBooking;
  } catch (error) {
    console.error("addBooking error:", error);
    throw new Error("Failed to save booking");
  }
};

export const getBooking = async (pnr) => {
  if (!pnr || typeof pnr !== "string") {
    throw new Error("Invalid PNR");
  }

  try {
    // Try MongoDB first
    const activeDb = await getMongoDb();
    if (activeDb && bookingsCollection) {
      try {
        const doc = await bookingsCollection.findOne({ pnr });
        if (doc) return doc;
      } catch (error) {
        console.warn("MongoDB read failed, using fallback:", error.message);
      }
    }

    // Fallback to file
    const bookings = await readBookings();
    return bookings.find((booking) => booking.pnr === pnr) || null;
  } catch (error) {
    console.error("getBooking error:", error);
    throw new Error("Failed to retrieve booking");
  }
};

export const getDbStatus = async () => {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) return "not_configured";

  try {
    if (db) return "connected";
    const activeDb = await getMongoDb();
    return activeDb ? "connected" : "disconnected";
  } catch (err) {
    return "error";
  }
};
