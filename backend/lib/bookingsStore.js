import fs from "fs/promises";
import path from "path";
import { MongoClient } from "mongodb";
import { fileURLToPath } from "url";

const bookingsFile = process.env.VERCEL 
  ? "/tmp/bookings.json" 
  : fileURLToPath(new URL("../data/bookings.json", import.meta.url));

// MongoDB configuration
const mongoUri = process.env.MONGODB_URI;
let mongoClient = null;
let db = null;
let bookingsCollection = null;

const getMongoDb = async () => {
  if (!mongoUri) return null;
  if (db) return db;
  try {
    mongoClient = new MongoClient(mongoUri, { connectTimeoutMS: 5000, serverSelectionTimeoutMS: 5000 });
    await mongoClient.connect();
    db = mongoClient.db("ksrtc");
    bookingsCollection = db.collection("bookings");
    // Create an index on pnr for fast lookups
    await bookingsCollection.createIndex({ pnr: 1 }, { unique: true });
    console.log("Connected to MongoDB for bookings store.");
    return db;
  } catch (error) {
    console.error("Failed to connect to MongoDB, falling back to JSON file:", error.message);
    mongoClient = null;
    db = null;
    bookingsCollection = null;
    return null;
  }
};

const ensureStore = async () => {
  const dir = path.dirname(bookingsFile);
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (error) {
    // ignore
  }
  try {
    await fs.access(bookingsFile);
  } catch (error) {
    await fs.writeFile(bookingsFile, "[]", "utf8");
  }
};

const readBookings = async () => {
  await getMongoDb();
  if (bookingsCollection) {
    try {
      const docs = await bookingsCollection.find({}).sort({ storedAt: -1 }).toArray();
      return docs;
    } catch (error) {
      console.error("MongoDB readBookings error, falling back:", error.message);
    }
  }
  
  await ensureStore();
  const raw = await fs.readFile(bookingsFile, "utf8");
  try {
    return JSON.parse(raw || "[]");
  } catch (error) {
    return [];
  }
};

const writeBookings = async (bookings) => {
  await getMongoDb();
  if (bookingsCollection) {
    // MongoDB is operational; file sync is not needed
    return;
  }
  await ensureStore();
  await fs.writeFile(bookingsFile, JSON.stringify(bookings, null, 2), "utf8");
};

const addBooking = async (booking) => {
  const cleanedBooking = {
    ...booking,
    storedAt: new Date().toISOString()
  };
  
  await getMongoDb();
  if (bookingsCollection) {
    try {
      const { _id, ...docWithoutId } = cleanedBooking;
      await bookingsCollection.replaceOne({ pnr: cleanedBooking.pnr }, docWithoutId, { upsert: true });
      return cleanedBooking;
    } catch (error) {
      console.error("MongoDB addBooking error, falling back to file write:", error.message);
    }
  }
  
  const bookings = await readBookings();
  const filtered = bookings.filter((item) => item.pnr !== cleanedBooking.pnr);
  filtered.unshift(cleanedBooking);
  await writeBookings(filtered);
  return cleanedBooking;
};

const getBooking = async (pnr) => {
  await getMongoDb();
  if (bookingsCollection) {
    try {
      const doc = await bookingsCollection.findOne({ pnr });
      return doc;
    } catch (error) {
      console.error("MongoDB getBooking error, falling back:", error.message);
    }
  }
  
  const bookings = await readBookings();
  return bookings.find((booking) => booking.pnr === pnr);
};

const getDbStatus = async () => {
  if (!mongoUri) return "not_configured";
  try {
    if (db) return "connected";
    const activeDb = await getMongoDb();
    return activeDb ? "connected" : "disconnected";
  } catch (err) {
    return "error";
  }
};

export { readBookings, writeBookings, addBooking, getBooking, getDbStatus };