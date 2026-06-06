import fs from "fs/promises";
import path from "path";

const bookingsFile = path.resolve(new URL("../data/bookings.json", import.meta.url).pathname);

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
  await ensureStore();
  const raw = await fs.readFile(bookingsFile, "utf8");
  try {
    return JSON.parse(raw || "[]");
  } catch (error) {
    return [];
  }
};

const writeBookings = async (bookings) => {
  await ensureStore();
  await fs.writeFile(bookingsFile, JSON.stringify(bookings, null, 2), "utf8");
};

const addBooking = async (booking) => {
  const bookings = await readBookings();
  const cleanedBooking = {
    ...booking,
    storedAt: new Date().toISOString()
  };
  const filtered = bookings.filter((item) => item.pnr !== cleanedBooking.pnr);
  filtered.unshift(cleanedBooking);
  await writeBookings(filtered);
  return cleanedBooking;
};

const getBooking = async (pnr) => {
  const bookings = await readBookings();
  return bookings.find((booking) => booking.pnr === pnr);
};

export { readBookings, writeBookings, addBooking, getBooking };