import React, { useState, useEffect, useRef } from "react";
import { Search, MapPin, Calendar, Users, ShieldAlert, Award, Clock } from "lucide-react";
import QRCode from "qrcode";
import { DEPOT_LIST } from "../data/depots";
import { FLEET_TYPES } from "../data/fleet";
import { useTranslation } from "../i18n";
import KSRTCMap from "./KSRTCMap";
import { useDirectionsRoute } from "../hooks/useDirectionsRoute";
import { formatIST } from "../lib/time";
import LocationSelector from "./LocationSelector";

const calculateDistanceKm = (o, d) => {
  if (!o || !d) return 0;
  const rad = Math.PI / 180;
  const lat1 = o.lat * rad;
  const lat2 = d.lat * rad;
  const dLat = (d.lat - o.lat) * rad;
  const dLng = (d.lng - o.lng) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineD = 6371 * c;
  return parseFloat((straightLineD * 1.3).toFixed(1));
};

const generateRouteWaypoints = (origin, dest) => {
  if (!origin || !dest) return [];
  // Use the booked origin and destination only so live tracking stops match the actual route.
  return [origin, dest];
};

const RESTAURANT_PARTNERS = [
  { name: "Aryaas Veg Restaurant", cuisine: "Pure Vegetarian South Indian", lat: 9.9816, lng: 76.2998 },
  { name: "Thali Junction", cuisine: "Kerala Thali & Snacks", lat: 10.0140, lng: 76.3100 },
  { name: "Munnar Spice Café", cuisine: "Tea & Local Delights", lat: 10.0894, lng: 77.0595 },
  { name: "Cochin Express", cuisine: "Express South Indian Meals", lat: 9.9312, lng: 76.2673 },
  { name: "Malabar Tiffin", cuisine: "North Kerala Cuisine", lat: 11.2588, lng: 75.7804 }
];

export default function JourneyPlanner({ onBookTicket, activeTab, setActiveTab, setLiveTrackingBus, theme: appTheme }) {
  const { t, lang } = useTranslation();
  const localizedName = (item) => {
    if (!item) return "";
    if (lang === "ML") return item.nameMl || item.name;
    if (lang === "HI") return item.nameHi || item.name;
    if (lang === "TA") return item.nameTa || item.name;
    if (lang === "BN") return item.nameBn || item.name;
    return item.name;
  };

  const parseTimeToMinutes = (timeString) => {
    if (!timeString) return 0;
    const [hours, minutes] = timeString.split(":").map((val) => parseInt(val, 10));
    return (Number.isFinite(hours) ? hours : 0) * 60 + (Number.isFinite(minutes) ? minutes : 0);
  };

  // Return current date/time parts in IST (Asia/Kolkata)
  const getNowISTParts = () => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
    const parts = fmt.formatToParts(new Date());
    const find = (type) => parts.find((p) => p.type === type)?.value || "00";
    return {
      year: Number(find("year")),
      month: Number(find("month")),
      day: Number(find("day")),
      hour: Number(find("hour")),
      minute: Number(find("minute"))
    };
  };

  const isSameDate = (dateString) => {
    if (!dateString) return false;
    const [y, m, d] = dateString.split("-").map((v) => Number(v));
    const now = getNowISTParts();
    return y === now.year && m === now.month && d === now.day;
  };

  const getNowMinutes = () => {
    const now = getNowISTParts();
    return now.hour * 60 + now.minute;
  };

  const getNowTimeString = () => {
    const now = getNowISTParts();
    const hh = String(now.hour).padStart(2, "0");
    const mm = String(now.minute).padStart(2, "0");
    return `${hh}:${mm}`;
  };
  const searchStartMinutesRef = useRef(getNowMinutes());

  const getSearchStartMinutes = () => {
    const requestedMinutes = parseTimeToMinutes(searchTime);
    if (!searchDate || !isSameDate(searchDate)) {
      return requestedMinutes;
    }
    return Math.max(searchStartMinutesRef.current, requestedMinutes);
  };

  const canBoardBus = (bus) => {
    if (!bus) return false;
    const departMinutes = parseTimeToMinutes(bus.depTime);
    return departMinutes >= getSearchStartMinutes();
  };

  const [theme, setTheme] = useState(() =>
    appTheme ? appTheme : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  );

  useEffect(() => {
    if (appTheme) {
      setTheme(appTheme);
      return;
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (e) => setTheme(e.matches ? "dark" : "light");
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
    } else {
      mediaQuery.addListener(handleChange);
    }
    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleChange);
      } else {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, [appTheme]);

  const [originText, setOriginText] = useState("");
  const [destText, setDestText] = useState("");
  const [origin, setOrigin] = useState(null);
  const [destination, setDestination] = useState(null);
  const [showOriginSuggestions, setShowOriginSuggestions] = useState(false);
  const [showDestSuggestions, setShowDestSuggestions] = useState(false);
  const [searchDate, setSearchDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [searchTime, setSearchTime] = useState(() => getNowTimeString());

  const [userLocation, setUserLocation] = useState(null);
  const [nearbyDepots, setNearbyDepots] = useState([]);
  const [nearbyRestaurants, setNearbyRestaurants] = useState([]);
  const [locationStatus, setLocationStatus] = useState("detecting");

  useEffect(() => {
    const loadNearby = (coords) => {
      const sortedDepots = [...DEPOT_LIST]
        .map((d) => ({ ...d, distanceKm: calculateDistanceKm(coords, d) }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 3);

      const sortedRestaurants = [...RESTAURANT_PARTNERS]
        .map((r) => ({ ...r, distanceKm: calculateDistanceKm(coords, r) }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 3);

      setNearbyDepots(sortedDepots);
      setNearbyRestaurants(sortedRestaurants);
    };

    const handleLocationSuccess = (pos) => {
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setUserLocation(coords);
      setLocationStatus("ready");
      loadNearby(coords);
    };

    const handleLocationError = () => {
      // Automatically fallback to IP-based location if GPS is denied/fails
      // so we can show the correct nearest depot instead of Kochi.
      handleUseIP();
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(handleLocationSuccess, handleLocationError, { timeout: 8000 });
    } else {
      handleLocationError();
    }
  }, []);

  const handleSelectLocation = async (coords, label) => {
    if (!coords) {
      setLocationStatus('detecting');
      return;
    }
    setUserLocation(coords);
    loadNearby(coords);
    setLocationStatus('ready');
  };

  const handleRetryGeo = () => {
    setLocationStatus('detecting');
    if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => {
      const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
      setUserLocation(coords);
      loadNearby(coords);
      setLocationStatus('ready');
    }, () => setLocationStatus('denied'));
  };

  const handleUseIP = async () => {
    try {
      const res = await fetch('https://ipapi.co/json/');
      const data = await res.json();
      if (data.latitude && data.longitude) {
        const coords = { lat: data.latitude, lng: data.longitude };
        setUserLocation(coords);
        loadNearby(coords);
        setLocationStatus('ready');
      } else {
        throw new Error("No IP coords");
      }
    } catch (e) {
      console.warn('IP lookup failed', e);
      setUserLocation(null);
      setLocationStatus("denied");
    }
  };

  const [buses, setBuses] = useState([]);
  const [searched, setSearched] = useState(false);
  const [selectedBus, setSelectedBus] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [passengerCount, setPassengerCount] = useState(1);
  const [passengerCountInput, setPassengerCountInput] = useState("1");
  const [searchTrigger, setSearchTrigger] = useState(0);
  const [bookingStep, setBookingStep] = useState("search"); // search -> seats -> details -> ticket
  const [holdTime, setHoldTime] = useState(300); // 5 minutes timer
  const [sortPreference, setSortPreference] = useState("fastest"); // fastest | cheapest | fewest

  // Route search history
  const [searchHistory, setSearchHistory] = useState(() => {
    return JSON.parse(localStorage.getItem("ksrtc_search_history") || "[]");
  });

  useEffect(() => {
    if (passengerCountInput === "") return;
    const value = parseInt(passengerCountInput, 10);
    if (!Number.isNaN(value)) {
      setPassengerCount(Math.max(1, Math.min(6, value)));
    }
  }, [passengerCountInput]);

  useEffect(() => {
    setPassengerCountInput(String(passengerCount));
  }, [passengerCount]);

  const [passengerName, setPassengerName] = useState("");
  const [passengerPhone, setPassengerPhone] = useState("");
  const [passengerAge, setPassengerAge] = useState("");
  const [passengerGender, setPassengerGender] = useState("Male");
  const [concessionType, setConcessionType] = useState("None"); // None, School (75%), College (50%), BPL (100%)
  const [generatedTicket, setGeneratedTicket] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState("");

  useEffect(() => {
    if (generatedTicket?.pnr) {
      QRCode.toDataURL(`PNR:${generatedTicket.pnr}`, { width: 150, margin: 1 })
        .then(setQrCodeUrl)
        .catch(console.error);
    }
  }, [generatedTicket?.pnr]);
  const [passengerDisabled, setPassengerDisabled] = useState(false);
  const [showWaitlistModal, setShowWaitlistModal] = useState(false);
  const [waitlistedBus, setWaitlistedBus] = useState(null);

  const [swapRotation, setSwapRotation] = useState(0);
  const [selectedBusType, setSelectedBusType] = useState("All");
  const [savedRoutes, setSavedRoutes] = useState([
    { id: 1, origin: { id: "tvm_central", name: "Trivandrum Central", nameMl: "തിരുവനന്തപുരം", lat: 8.4831, lng: 76.9515 }, destination: { id: "ernakulam", name: "Ernakulam", nameMl: "എറണാകുളം", lat: 9.9816, lng: 76.2998 } },
    { id: 2, origin: { id: "ernakulam", name: "Ernakulam", nameMl: "എറണാകുളം", lat: 9.9816, lng: 76.2998 }, destination: { id: "kozhikode", name: "Kozhikode", nameMl: "കോഴിക്കോട്", lat: 11.2588, lng: 75.7804 } }
  ]);

  const handleSwap = () => {
    setSwapRotation(prev => prev + 180);
    const tempText = originText;
    setOriginText(destText);
    setDestText(tempText);

    const tempDepot = origin;
    setOrigin(destination);
    setDestination(tempDepot);

    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  };

  const timerRef = useRef(null);

  // Directions service hook
  const { routePolyline, distanceKm, durationMin, waypoints } = useDirectionsRoute(origin, destination);

  // Auto-complete suggestion lists
  const originSuggestions = DEPOT_LIST.filter(d =>
    d.name.toLowerCase().includes(originText.toLowerCase()) ||
    (d.nameMl || "").toLowerCase().includes(originText.toLowerCase())
  ).slice(0, 5);

  const destSuggestions = DEPOT_LIST.filter(d =>
    d.name.toLowerCase().includes(destText.toLowerCase()) ||
    (d.nameMl || "").toLowerCase().includes(destText.toLowerCase())
  ).slice(0, 5);

  const findDepotByDisplayName = (text) => {
    if (!text) return null;
    const normalized = text.trim().toLowerCase();
    // 1. Exact match
    const exact = DEPOT_LIST.find(d =>
      d.name.toLowerCase() === normalized ||
      (d.nameMl || "").toLowerCase() === normalized ||
      (d.nameHi || "").toLowerCase() === normalized ||
      (d.nameTa || "").toLowerCase() === normalized ||
      (d.nameBn || "").toLowerCase() === normalized
    );
    if (exact) return exact;
    // 2. Starts-with match (handles "Ernakulam" when list has "Ernakulam KSRTC")
    const starts = DEPOT_LIST.find(d =>
      d.name.toLowerCase().startsWith(normalized) ||
      (d.nameMl || "").toLowerCase().startsWith(normalized)
    );
    if (starts) return starts;
    // 3. Contains match (partial typing)
    return DEPOT_LIST.find(d =>
      d.name.toLowerCase().includes(normalized) ||
      (d.nameMl || "").toLowerCase().includes(normalized)
    ) || null;
  };

  // Determine Peak / Normal / Off-peak pricing multiplier
  // Off-peak: Tue/Wed (0.85x), Peak: Sat/Sun (1.20x), Normal: Mon/Thu/Fri (1.00x)
  const getFareMultiplier = (dateStr) => {
    const day = new Date(dateStr).getDay();
    if (day === 2 || day === 3) return { multiplier: 0.85, label: "🟢 Off-Peak (-15%)", color: "text-green-500", type: "Off-Peak" };
    if (day === 0 || day === 6) return { multiplier: 1.20, label: "🔴 Peak (+20%)", color: "text-red-500", type: "Peak" };
    return { multiplier: 1.00, label: "🟡 Normal", color: "text-yellow-500", type: "Normal" };
  };

  const farePolicy = getFareMultiplier(searchDate);

  const handleSearch = (e) => {
    e.preventDefault();
    console.log("🔍 [Search] Triggered - origin:", origin?.name, "dest:", destination?.name);

    let routeOrigin = origin;
    let routeDestination = destination;

    if (!routeOrigin && originText) {
      const matchedOrigin = findDepotByDisplayName(originText);
      if (matchedOrigin) {
        routeOrigin = matchedOrigin;
        setOrigin(matchedOrigin);
        setOriginText(matchedOrigin.name);
      }
    }

    if (!routeDestination && destText) {
      const matchedDest = findDepotByDisplayName(destText);
      if (matchedDest) {
        routeDestination = matchedDest;
        setDestination(matchedDest);
        setDestText(matchedDest.name);
      }
    }

    if (!routeOrigin || !routeDestination) {
      setSearchError("Please select a valid origin and destination from the suggestions list.");
      console.warn("❌ [Search] Missing origin or destination");
      return;
    }
    setSearchError(null);
    // Delegate to performSearch which handles the full bus-generation logic
    performSearch(routeOrigin, routeDestination);
  };

  useEffect(() => {
    const prefill = localStorage.getItem("ksrtc_nlp_prefill");
    if (prefill) {
      try {
        const { origin: prefOrigin, destination: prefDest, autoSearch } = JSON.parse(prefill);
        const matchedOrigin = DEPOT_LIST.find(d => d.name === prefOrigin || d.nameMl === prefOrigin);
        const matchedDest = DEPOT_LIST.find(d => d.name === prefDest || d.nameMl === prefDest);

        if (matchedOrigin && matchedDest) {
          setOrigin(matchedOrigin);
          setOriginText(matchedOrigin.name);
          setDestination(matchedDest);
          setDestText(matchedDest.name);
          // Close any open suggestion dropdowns
          setShowOriginSuggestions(false);
          setShowDestSuggestions(false);
          localStorage.removeItem("ksrtc_nlp_prefill");

          if (autoSearch) {
            // Directly trigger search after state update — avoids stale closure
            setTimeout(() => {
              const mockEvent = { preventDefault: () => {} };
              // Build a self-contained search with the matched depots
              setSearchTrigger(prev => prev + 1);
              // Store refs for the trigger useEffect to pick up
              pendingAutoSearchRef.current = { origin: matchedOrigin, destination: matchedDest };
            }, 200);
          }
        }
      } catch (e) {
        console.error(e);
      }
    }
  }, [activeTab]);

  // Ref to hold auto-search depots so trigger effect doesn't use stale closure
  const pendingAutoSearchRef = React.useRef(null);

  // Core search function that accepts depot objects directly — avoids stale closure
  const performSearch = React.useCallback((routeOrigin, routeDestination) => {
    if (!routeOrigin || !routeDestination) return;
    if (routeOrigin.id === routeDestination.id) {
      alert("Please choose a different destination than the origin.");
      return;
    }
    try {
      const currentSearchStart = isSameDate(searchDate) ? getNowMinutes() : parseTimeToMinutes(searchTime);
      searchStartMinutesRef.current = currentSearchStart;
      const routeDistance = distanceKm || calculateDistanceKm(routeOrigin, routeDestination);
      const routeDuration = durationMin || Math.round((routeDistance / 55) * 60);
      const searchStart = Math.max(currentSearchStart, parseTimeToMinutes(searchTime));

      const formatTime = (totalMinutes) => {
        const dayMinutes = 24 * 60;
        const normalized = ((totalMinutes % dayMinutes) + dayMinutes) % dayMinutes;
        const hh = String(Math.floor(normalized / 60)).padStart(2, "0");
        const mm = String(normalized % 60).padStart(2, "0");
        return `${hh}:${mm}`;
      };

      const availableBuses = FLEET_TYPES.map((fleet, idx) => {
        const speed = (fleet.speedMin + fleet.speedMax) / 2;
        const durationHours = routeDistance / speed;
        const durationMinutes = Math.round(durationHours * 60);
        const rawBase = fleet.isFlat ? fleet.flatFare : routeDistance * fleet.ratePerKm;
        const baseFare = fleet.isFlat ? fleet.flatFare : Math.max(rawBase, fleet.minFare || 10);
        const flexiFare = fleet.isFlat ? fleet.flatFare : baseFare * farePolicy.multiplier;
        const totalFare = flexiFare * 1.05;
        const offsetMinutes = idx * 45 + (idx % 2 === 0 ? 0 : 12);
        const departMinutes = searchStart + offsetMinutes;
        const seatsAvailable = idx === 1 ? 0 : Math.max(0, Math.floor(Math.random() * 15) + 5);
        const isSurge = seatsAvailable > 0 && seatsAvailable < 8;
        const finalFare = isSurge ? totalFare * 1.15 : totalFare;
        return {
          id: `bus-${fleet.id}-${idx}`,
          fleet,
          depTime: formatTime(departMinutes),
          arrTime: formatTime(departMinutes + durationMinutes),
          fare: Math.round(finalFare),
          baseFare: Math.round(baseFare),
          duration: durationMinutes,
          seatsAvailable,
          isSurge,
          busNumber: `KL-15-${fleet.swift ? "SW" : "N"}-${1000 + idx}`,
          co2Saved: parseFloat((routeDistance * 0.12).toFixed(1)),
          routeDistanceKm: parseFloat(routeDistance.toFixed(1)),
          routeDurationMin: routeDuration
        };
      });

      setBuses(availableBuses);
      setSearched(true);
      setBookingStep("search");
      setSelectedBus(null);
      setSearchError(null);

      const historyEntry = { origin: routeOrigin.name, destination: routeDestination.name, date: searchDate };
      setSearchHistory(prev => {
        const filtered = prev.filter(h => !(h.origin === historyEntry.origin && h.destination === historyEntry.destination));
        return [historyEntry, ...filtered].slice(0, 5);
      });
    } catch (err) {
      console.error("Search error:", err);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDate, searchTime, farePolicy, distanceKm, durationMin]);

  useEffect(() => {
    if (searchTrigger > 0) {
      const pending = pendingAutoSearchRef.current;
      if (pending) {
        pendingAutoSearchRef.current = null;
        performSearch(pending.origin, pending.destination);
      } else if (origin && destination) {
        performSearch(origin, destination);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTrigger]);

  // Seat Hold Timer logic
  useEffect(() => {
    if (bookingStep === "seats") {
      setHoldTime(300);
      timerRef.current = setInterval(() => {
        setHoldTime((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            alert("Seat hold time expired! Please select seats again.");
            setBookingStep("search");
            setSelectedSeats([]);
            return 300;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [bookingStep]);

  const selectBus = (bus) => {
    setSelectedBus(bus);
    setSelectedSeats([]);
    setBookingStep("seats");
  };

  const handleSeatClick = (seatNo) => {
    if (selectedSeats.includes(seatNo)) {
      setSelectedSeats(selectedSeats.filter(s => s !== seatNo));
    } else {
      if (selectedSeats.length >= passengerCount) {
        alert(`You can only select ${passengerCount} seat${passengerCount > 1 ? "s" : ""} for this booking.`);
        return;
      }
      setSelectedSeats([...selectedSeats, seatNo]);
    }
  };

  const handleConfirmSeats = () => {
    if (selectedSeats.length === 0) return;
    setBookingStep("details");
  };

  // Search error state (shown when origin/destination text can't be matched)
  const [searchError, setSearchError] = useState(null);

  const handleBookSubmit = async (e) => {
    e.preventDefault();

    const ticketOrigin = origin || findDepotByDisplayName(originText);
    const ticketDestination = destination || findDepotByDisplayName(destText);

    if (!ticketOrigin || !ticketDestination) {
      alert("Please select both origin and destination before booking.");
      return;
    }

    if (ticketOrigin.id === ticketDestination.id) {
      alert("Origin and destination cannot be the same.");
      return;
    }

    if (!passengerName || !passengerAge || !passengerPhone || passengerPhone.length !== 10) {
      alert("Please complete the passenger details with a valid 10-digit mobile number.");
      return;
    }

    // Respect seat reservations rules
    const ladiesSeats = [5, 6, 9, 10, 13, 14];
    const gentsSeats = [17, 18, 21, 22, 25, 26];
    const disabledSeats = [1, 2];

    const invalidLadiesSeats = selectedSeats.filter(s => ladiesSeats.includes(s));
    const invalidGentsSeats = selectedSeats.filter(s => gentsSeats.includes(s));
    const invalidDisabledSeats = selectedSeats.filter(s => disabledSeats.includes(s));

    if (invalidLadiesSeats.length > 0 && passengerGender !== "Female") {
      alert(`Seat(s) ${invalidLadiesSeats.join(", ")} are reserved for female passengers only.`);
      return;
    }

    if (invalidGentsSeats.length > 0 && passengerGender !== "Male") {
      alert(`Seat(s) ${invalidGentsSeats.join(", ")} are reserved for male passengers only.`);
      return;
    }

    if (invalidDisabledSeats.length > 0 && !passengerDisabled) {
      alert(`Seat(s) ${invalidDisabledSeats.join(", ")} are reserved for passengers with physical disabilities (♿) only.`);
      return;
    }

    // Validate and apply digital student concession logic
    let concessionRate = 0;
    if (concessionType === "School") {
      if (selectedBus.fleet.id !== "ordinary") {
        alert("School concession (75% discount) is only applicable on Ordinary buses.");
        return;
      }
      concessionRate = 0.75;
    } else if (concessionType === "College") {
      if (selectedBus.fleet.id !== "ordinary" && selectedBus.fleet.id !== "fast_passenger") {
        alert("College concession (50% discount) is only applicable on Ordinary and Fast Passenger buses.");
        return;
      }
      concessionRate = 0.50;
    } else if (concessionType === "BPL") {
      if (selectedBus.fleet.id !== "ordinary") {
        alert("BPL concession (100% waiver) is only applicable on Ordinary buses.");
        return;
      }
      concessionRate = 1.00;
    }

    const baseCost = selectedBus.fare * selectedSeats.length;
    const discountedCost = baseCost * (1 - concessionRate);
    const finalAmount = Math.round(discountedCost);

    const pnr = "KL" + Math.floor(10000000 + Math.random() * 90000000);

    try {
      // 1. Create Razorpay order — with inline mock fallback when backend is unreachable
      let order;
      try {
        const response = await fetch('/api/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: finalAmount, receiptId: pnr, phoneNumber: passengerPhone
          })
        });
        if (!response.ok) throw new Error(`API ${response.status}`);
        order = await response.json();
      } catch (apiErr) {
        console.warn("Backend unavailable, using inline mock order:", apiErr.message);
        // Inline mock order — works without backend server
        order = {
          id: `order_mock_${Math.random().toString(36).substring(2, 11)}`,
          amount: finalAmount * 100,
          currency: "INR",
          is_mock: true
        };
      }

      if (!order.id) {
        alert("Failed to initialize payment gateway.");
        return;
      }

      // 2. Open Razorpay Checkout or mock payment for prototype
      const razorpayKey = order.razorpay_key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_mock_key';
      const options = {
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency,
        name: "KSRTC AI Connect",
        description: `Booking PNR: ${pnr}`,
        order_id: order.id,
        handler: async function (paymentResponse) {
          try {
            // 3. Verify Payment Signature — skip for mock payments
            if (!paymentResponse.razorpay_payment_id?.startsWith("pay_mock")) {
              const verifyRes = await fetch('/api/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: paymentResponse.razorpay_order_id,
                  paymentId: paymentResponse.razorpay_payment_id,
                  signature: paymentResponse.razorpay_signature
                })
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok || !verifyData.success) {
                alert("Payment verification failed. Please contact support.");
                return;
              }
            }

            // --- Payment Verified, Proceed to Ticket Generation ---
            // Construct ticket object
            const ticketObj = {
              pnr,
              origin: ticketOrigin.name,
              originMl: ticketOrigin.nameMl,
              originLat: ticketOrigin.lat,
              originLng: ticketOrigin.lng,
              destination: ticketDestination.name,
              destinationMl: ticketDestination.nameMl,
              destinationLat: ticketDestination.lat,
              destinationLng: ticketDestination.lng,
              busName: selectedBus.fleet.name,
              busId: selectedBus.id,
              busNumber: selectedBus.busNumber || `KL-15-SW-${Math.floor(1000 + Math.random() * 9000)}`,
              seats: selectedSeats.join(", "),
              passengerCount,
              passenger: passengerName,
              age: passengerAge,
              gender: passengerGender,
              phone: passengerPhone,
              fare: finalAmount,
              date: searchDate,
              time: selectedBus.depTime,
              arrTime: selectedBus.arrTime,
              routeDistanceKm: distanceKm || calculateDistanceKm(ticketOrigin, ticketDestination),
              routeDurationMin: durationMin || Math.round(((distanceKm || calculateDistanceKm(ticketOrigin, ticketDestination)) / 55) * 60),
              routePolyline: routePolyline || [],
              waypoints: waypoints && waypoints.length > 0 ? waypoints : [ticketOrigin, ticketDestination],
              speed: (selectedBus.fleet.speedMin + selectedBus.fleet.speedMax) / 2,
              co2Saved: parseFloat((selectedBus.co2Saved * selectedSeats.length).toFixed(1)),
              paymentId: paymentResponse.razorpay_payment_id
            };

            // Save ticket into bookings storage
            const bookings = JSON.parse(localStorage.getItem("ksrtc_bookings") || "[]");
            bookings.unshift(ticketObj);
            localStorage.setItem("ksrtc_bookings", JSON.stringify(bookings));

            // Also add to Admin Manifest Log
            const manifest = JSON.parse(localStorage.getItem("ksrtc_manifest") || "[]");
            manifest.unshift({
              pnr,
              route: `${ticketOrigin.name} → ${ticketDestination.name}`,
              bus: selectedBus.fleet.name,
              seats: selectedSeats.join(", "),
              passenger: passengerName,
              phone: passengerPhone,
              fare: finalAmount,
              timestamp: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
            });
            localStorage.setItem("ksrtc_manifest", JSON.stringify(manifest));

            // Trigger haptic feedback vibration
            if (navigator.vibrate) {
              navigator.vibrate([100, 50, 100]);
            }

            setGeneratedTicket(ticketObj);
            if (onBookTicket) onBookTicket(ticketObj);
            setBookingStep("ticket");
          } catch (e) {
            console.error("Payment Verification Error", e);
            alert("Error verifying payment.");
          }
        },
        prefill: {
          name: passengerName,
          contact: passengerPhone
        },
        theme: {
          color: "#C62828"
        }
      };

      if (order.is_mock || razorpayKey === 'rzp_test_mock_key') {
        console.log("Mock order or mock key detected. Bypassing Razorpay popup and simulating successful payment...");
        setTimeout(() => {
          options.handler({
            razorpay_order_id: order.id || "order_mock_123",
            razorpay_payment_id: `pay_mock_${Math.random().toString(36).substring(2, 11)}`,
            razorpay_signature: "mock_signature"
          });
        }, 1500);
      } else if (!window.Razorpay) {
        alert("Razorpay checkout did not load. Please refresh the page and try again.");
        return;
      } else {
        const rzp = new window.Razorpay(options);
        rzp.on('payment.failed', function (response) {
          alert("Payment failed: " + response.error.description);
        });
        rzp.open();
      }
    } catch (error) {
      console.error("Order creation failed", error);
      alert("Failed to initiate payment.");
    }
  };

  const handleJoinWaitlistClick = (bus) => {
    setWaitlistedBus(bus);
    setShowWaitlistModal(true);
  };

  const handleConfirmWaitlist = (e) => {
    e.preventDefault();
    const waitlistName = e.target.waitlistName.value;
    const waitlistPhone = e.target.waitlistPhone.value;

    if (!waitlistName || !waitlistPhone) return;

    const waitlistEntry = {
      id: "WL" + Math.floor(100000 + Math.random() * 900000),
      busId: waitlistedBus.id,
      busName: waitlistedBus.fleet.name,
      depTime: waitlistedBus.depTime,
      origin: origin.name,
      destination: destination.name,
      date: searchDate,
      name: waitlistName,
      phone: waitlistPhone,
      timestamp: new Date().toLocaleString()
    };

    const waitlists = JSON.parse(localStorage.getItem("ksrtc_waitlists") || "[]");
    waitlists.unshift(waitlistEntry);
    localStorage.setItem("ksrtc_waitlists", JSON.stringify(waitlists));

    const manifest = JSON.parse(localStorage.getItem("ksrtc_manifest") || "[]");
    manifest.unshift({
      pnr: waitlistEntry.id,
      route: `${origin.name} → ${destination.name} (WAITLIST)`,
      bus: waitlistedBus.fleet.name,
      seats: "WL-PENDING",
      passenger: waitlistName,
      fare: 0,
      timestamp: new Date().toLocaleString()
    });
    localStorage.setItem("ksrtc_manifest", JSON.stringify(manifest));

    alert(`Success! You have joined the Waitlist for ${waitlistedBus.fleet.name}. Waitlist ID: ${waitlistEntry.id}. You will be notified of any cancellations.`);
    setShowWaitlistModal(false);
    setWaitlistedBus(null);
  };

  return (
    <div style={{ padding: "16px", overflowY: "auto", flex: 1, paddingBottom: "max(16px, env(safe-area-inset-bottom))" }} className="elephant-watermark-container">
      {bookingStep === "search" && (
        <>
          {/* Nearest Depot Banner */}
          {nearbyDepots.length > 0 && (
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "rgba(198,40,40,0.06)",
              border: "0.5px solid rgba(198,40,40,0.2)",
              marginBottom: 12,
              fontSize: "11px"
            }}>
              <MapPin size={13} color="var(--ksrtc-red)" />
              <span style={{ color: "var(--text-secondary)" }}>
                Nearest depot: <strong style={{ color: "var(--text-primary)" }}>{nearbyDepots[0].name}</strong> — {nearbyDepots[0].distanceKm.toFixed(1)} km away
              </span>
            </div>
          )}

          {/* Greeting Section */}
          <div style={{ padding: "8px 4px 16px 4px" }}>
            <div style={{ fontSize: "12px", fontFamily: "var(--font-body)", fontWeight: 500, letterSpacing: "0.12em", color: "var(--text-muted)" }}>
              KERALA STATE TRANSPORT
            </div>
            <div className="display-title" style={{ marginTop: "4px" }}>
              {t("where_to")}
            </div>
          </div>

          {/* Centered Kerala elephant watermark behind search card */}
          <div style={{ position: "relative" }}>
            <svg viewBox="0 0 100 100" className="elephant-watermark" style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "240px",
              height: "240px",
              opacity: 0.02,
              pointerEvents: "none"
            }}>
              <path d="M70,50 C75,45 80,48 85,52 C88,54 90,60 88,65 C85,72 80,75 75,70 C72,68 70,60 70,50 Z M40,60 C35,65 25,65 20,55 C18,50 15,35 25,25 C35,15 50,20 55,30 C58,35 60,45 55,52 C50,60 45,58 40,60 Z M15,40 C10,40 5,45 5,50 C5,58 10,60 12,58 C14,56 16,42 15,40 Z" fill="currentColor" />
            </svg>

            {/* Main search panel */}
            <div className="ksrtc-card card-level-3" style={{ position: "relative", zIndex: 5 }}>
              <h2 className="section-title" style={{ marginBottom: "16px" }}>{t("book_ticket")}</h2>

              <form onSubmit={handleSearch} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {/* FROM input */}
                <div style={{ position: "relative" }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("origin")}</label>
                  <div style={{ display: "flex", alignItems: "center", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", height: "52px", backgroundColor: "var(--surface-2)" }}>
                    <MapPin size={16} color="var(--ksrtc-red)" style={{ marginRight: "8px" }} />
                    <input
                      type="text"
                      placeholder={t("search_origin_depot")}
                      value={originText}
                      onChange={(e) => {
                        setOriginText(e.target.value);
                        setShowOriginSuggestions(true);
                      }}
                      onFocus={() => setShowOriginSuggestions(true)}
                      style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "14px", height: "100%", padding: 0 }}
                    />
                  </div>
                  {showOriginSuggestions && originSuggestions.length > 0 && (
                    <div className="card-level-2" style={{ position: "absolute", width: "100%", zIndex: 50, marginTop: "4px", maxHeight: "150px", overflowY: "auto" }}>
                      {originSuggestions.map((d) => (
                        <div
                          key={d.id}
                          onClick={() => {
                            setOrigin(d);
                            setOriginText(d.name);
                            setShowOriginSuggestions(false);
                          }}
                          style={{ padding: "10px 12px", cursor: "pointer", borderBottom: "0.5px solid var(--border-muted)", fontSize: "13px" }}
                        >
                          {d.name}{lang !== "EN" && (
                            <span style={{ fontSize: "10px", color: "var(--text-muted)" }}> ({lang === "ML" ? (d.nameMl || d.name) : lang === "HI" ? (d.nameHi || d.name) : lang === "TA" ? (d.nameTa || d.name) : lang === "BN" ? (d.nameBn || d.name) : d.name})</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Swap Row */}
                <div style={{ position: "relative", height: "8px", margin: "12px 0", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ width: "100%", borderTop: "1.5px dotted var(--border)", opacity: 0.6 }} />
                  <button
                    type="button"
                    onClick={handleSwap}
                    className="btn-icon"
                    style={{
                      position: "absolute",
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      transform: `rotate(${swapRotation}deg)`,
                      transition: "transform 250ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                      backgroundColor: "var(--surface-1)",
                      border: "0.5px solid var(--border)",
                      color: "var(--text-secondary)",
                      zIndex: 10
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M7 16V4M7 4L3 8M7 4L11 8M17 8v12M17 20l-4-4M17 20l4-4" />
                    </svg>
                  </button>
                </div>

                {/* TO input */}
                <div style={{ position: "relative" }}>
                  <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("destination")}</label>
                  <div style={{ display: "flex", alignItems: "center", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", height: "52px", backgroundColor: "var(--surface-2)" }}>
                    <MapPin size={16} color="var(--ksrtc-red)" style={{ marginRight: "8px" }} />
                    <input
                      type="text"
                      placeholder={t("search_destination")}
                      value={destText}
                      onChange={(e) => {
                        setDestText(e.target.value);
                        setShowDestSuggestions(true);
                      }}
                      onFocus={() => setShowDestSuggestions(true)}
                      style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "14px", height: "100%", padding: 0 }}
                    />
                  </div>
                  {showDestSuggestions && destSuggestions.length > 0 && (
                    <div className="card-level-2" style={{ position: "absolute", width: "100%", zIndex: 50, marginTop: "4px", maxHeight: "150px", overflowY: "auto" }}>
                      {destSuggestions.map((d) => (
                        <div
                          key={d.id}
                          onClick={() => {
                            setDestination(d);
                            setDestText(d.name);
                            setShowDestSuggestions(false);
                          }}
                          style={{ padding: "10px 12px", cursor: "pointer", borderBottom: "0.5px solid var(--border-muted)", fontSize: "13px" }}
                        >
                          {d.name}{lang !== "EN" && (
                            <span style={{ fontSize: "10px", color: "var(--text-muted)" }}> ({lang === "ML" ? (d.nameMl || d.name) : lang === "HI" ? (d.nameHi || d.name) : lang === "TA" ? (d.nameTa || d.name) : lang === "BN" ? (d.nameBn || d.name) : d.name})</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Date, Time and Passenger row */}
                <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                  <div style={{ flex: 1, minWidth: "160px", display: "flex", alignItems: "center", border: "0.5px solid var(--border-muted)", borderRadius: "var(--radius-pill)", padding: "0 12px", height: "36px" }}>
                    <Calendar size={14} style={{ marginRight: "6px", color: "var(--ksrtc-red)" }} />
                    <input
                      type="date"
                      value={searchDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => setSearchDate(e.target.value)}
                      style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "12px", height: "100%", padding: 0 }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: "140px", display: "flex", alignItems: "center", border: "0.5px solid var(--border-muted)", borderRadius: "var(--radius-pill)", padding: "0 12px", height: "36px", gap: "6px" }}>
                    <Clock size={14} style={{ marginRight: "6px", color: "var(--ksrtc-red)" }} />
                    <input
                      type="time"
                      aria-label={t("departure_time")}
                      title={t("departure_time")}
                      value={searchTime}
                      onChange={(e) => setSearchTime(e.target.value)}
                      style={{ background: "none", border: "none", color: "var(--text-primary)", outline: "none", width: "100%", fontSize: "12px", height: "100%", padding: 0 }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: "160px", display: "flex", alignItems: "center", justifyContent: "space-between", border: "0.5px solid var(--border-muted)", borderRadius: "var(--radius-pill)", padding: "0 10px", height: "36px" }}>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(1, passengerCount - 1);
                        setPassengerCount(next);
                        setPassengerCountInput(String(next));
                      }}
                      aria-label="Decrease passenger count"
                      style={{ width: "28px", height: "28px", borderRadius: "50%", border: "1px solid var(--border-muted)", background: "none", color: "var(--text-primary)", cursor: "pointer", fontSize: "14px", padding: 0 }}
                    >
                      -
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={passengerCountInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (/^\d*$/.test(raw)) {
                          setPassengerCountInput(raw);
                        }
                      }}
                      onBlur={() => {
                        if (!passengerCountInput) {
                          setPassengerCountInput(String(passengerCount));
                          return;
                        }
                        const value = Math.max(1, Math.min(6, Number(passengerCountInput)));
                        setPassengerCount(value);
                        setPassengerCountInput(String(value));
                      }}
                      style={{ width: "36px", textAlign: "center", border: "none", background: "none", color: "var(--text-secondary)", fontSize: "11px", outline: "none", padding: "0" }}
                      aria-label="Passenger count"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(6, passengerCount + 1);
                        setPassengerCount(next);
                        setPassengerCountInput(String(next));
                      }}
                      aria-label="Increase passenger count"
                      style={{ width: "28px", height: "28px", borderRadius: "50%", border: "1px solid var(--border-muted)", background: "none", color: "var(--text-primary)", cursor: "pointer", fontSize: "14px", padding: 0 }}
                    >
                      +
                    </button>
                  </div>
                </div>
                {userLocation && (nearbyDepots.length > 0 || nearbyRestaurants.length > 0) && (
                  <div style={{ marginTop: "12px", padding: "12px", border: "0.5px solid var(--border-muted)", borderRadius: "var(--radius-md)", backgroundColor: theme === "dark" ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px", gap: "8px", flexWrap: "wrap" }}>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-primary)" }}>{t("nearby")}</div>
                      <div style={{ fontSize: "10px", color: "var(--text-secondary)" }}>
                        {locationStatus === "detecting"
                          ? t("locating")
                          : locationStatus === "fallback"
                            ? `${t("default_location")} (${lang === "ML" ? "എറണാകുളം" : "Ernakulam"})`
                            : `${t("found")} (${lang === "ML" ? "ജിപിഎസ്" : "GPS"})`}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {nearbyDepots.length > 0 && (
                        <div>
                          <div style={{ fontSize: "9px", fontWeight: 600, color: "var(--text-muted)", marginBottom: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                            🏢 STATIONS / DEPOTS
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            {nearbyDepots.slice(0, 2).map((d) => (
                              <div key={d.id} style={{ flex: "1 1 calc(50% - 3px)", minWidth: "110px", padding: "8px", borderRadius: "10px", backgroundColor: theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.95)", border: "1px solid var(--border)" }}>
                                <div style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.name.split(" ")[0]}</div>
                                <div style={{ fontSize: "10px", color: "var(--text-secondary)" }}>{d.distanceKm.toFixed(1)} km</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {nearbyRestaurants.length > 0 && (
                        <div>
                          <div style={{ fontSize: "9px", fontWeight: 600, color: "var(--text-muted)", marginBottom: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                            🍔 PARTNERED RESTSTOPS
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            {nearbyRestaurants.slice(0, 2).map((r) => (
                              <div key={r.name} style={{ flex: "1 1 calc(50% - 3px)", minWidth: "110px", padding: "8px", borderRadius: "10px", backgroundColor: theme === "dark" ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.95)", border: "1px solid var(--border)" }}>
                                <div style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.name.split(" ")[0]}</div>
                                <div style={{ fontSize: "10px", color: "var(--text-secondary)" }}>{r.distanceKm.toFixed(1)} km</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* FIND BUSES button */}
                <button type="submit" className="btn-primary" style={{ marginTop: "16px" }}>
                  <Search size={16} />
                  {t("search_buses")}
                </button>

                {/* Search Error Banner */}
                {searchError && (
                  <div style={{
                    marginTop: "10px",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    backgroundColor: "rgba(198,40,40,0.08)",
                    border: "1px solid rgba(198,40,40,0.25)",
                    fontSize: "12px",
                    color: "var(--ksrtc-red)",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    ⚠️ {searchError}
                  </div>
                )}
              </form>
            </div>
          </div>

          {!searched && (
            <div className="ksrtc-card card-level-1" style={{ padding: "12px", marginTop: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-primary)" }}>📍 {t("interactive_station_map") || "Interactive Station Map"}</span>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>{t("tap_depots_route") || "Tap depots to select route"}</span>
              </div>
              <KSRTCMap
                height="220px"
                depots={DEPOT_LIST}
                originId={origin?.id}
                destinationId={destination?.id}
                onClickDepot={(depot) => {
                  if (origin?.id === depot.id) {
                    setOrigin(null);
                    setOriginText("");
                  } else if (destination?.id === depot.id) {
                    setDestination(null);
                    setDestText("");
                  } else if (!origin) {
                    setOrigin(depot);
                    setOriginText(depot.name);
                  } else if (!destination) {
                    setDestination(depot);
                    setDestText(depot.name);
                  } else {
                    setOrigin(depot);
                    setOriginText(depot.name);
                    setDestination(null);
                    setDestText("");
                  }
                }}
              />
            </div>
          )}

          {/* Saved Routes (below search card) */}
          <div style={{ marginTop: "16px" }}>
            <div style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 500, letterSpacing: "0.08em" }}>
              {t("saved_routes")}
            </div>
            <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px" }}>
              {savedRoutes.map(route => (
                <div
                  key={route.id}
                  className="btn-ghost-chip"
                  style={{ display: "inline-flex", alignItems: "center", gap: "4px", paddingRight: "6px" }}
                >
                  <span
                    onClick={() => {
                      setOrigin(route.origin);
                      setOriginText(route.origin.name);
                      setDestination(route.destination);
                      setDestText(route.destination.name);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    {route.origin.name.split(" ")[0]} &rarr; {route.destination.name.split(" ")[0]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSavedRoutes(prev => prev.filter(r => r.id !== route.id))}
                    style={{ background: "none", border: "none", color: "var(--ksrtc-red)", cursor: "pointer", fontSize: "14px", padding: "0 2px", display: "inline-flex", alignItems: "center" }}
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Search History Chips */}
          {searchHistory.length > 0 && (
            <div style={{ marginTop: "12px" }}>
              <div style={{ fontSize: "10px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 600, letterSpacing: "0.08em" }}>
                🕐 RECENT SEARCHES
              </div>
              <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px" }}>
                {searchHistory.map((h, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="btn-ghost-chip"
                    style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                    onClick={() => {
                      const o = DEPOT_LIST.find(d => d.name === h.origin);
                      const dest = DEPOT_LIST.find(d => d.name === h.destination);
                      if (o && dest) {
                        setOrigin(o); setOriginText(o.name);
                        setDestination(dest); setDestText(dest.name);
                      }
                    }}
                  >
                    {h.origin.split(" ")[0]} → {h.destination.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Fare Strip */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            height: "40px",
            padding: "0 20px",
            borderTop: "0.5px solid var(--border)",
            borderBottom: "0.5px solid var(--border)",
            backgroundColor: "var(--surface-1)",
            margin: "16px -16px 0 -16px"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span className="pulse-red-dot" style={{ display: "inline-block", width: "6px", height: "6px", backgroundColor: "var(--ksrtc-red)", borderRadius: "50%" }} />
              <span style={{ fontSize: "13px", fontWeight: 500, color: "var(--text-secondary)" }}>
                {farePolicy.type === "Peak" ? t("peak_demand") : farePolicy.type === "Off-Peak" ? t("off_peak_hours") : t("normal_demand")}
              </span>
            </div>
            <span style={{
              fontSize: "11px",
              fontWeight: 600,
              padding: "2px 8px",
              borderRadius: "var(--radius-pill)",
              backgroundColor: farePolicy.type === "Peak"
                ? "rgba(198,40,40,0.12)"
                : farePolicy.type === "Off-Peak"
                  ? "rgba(48,209,88,0.10)"
                  : "var(--surface-2)",
              color: farePolicy.type === "Peak"
                ? "var(--ksrtc-red)"
                : farePolicy.type === "Off-Peak"
                  ? "#30D158"
                  : "var(--text-muted)"
            }}>
              {farePolicy.type === "Peak" ? t("peak_rate") : farePolicy.type === "Off-Peak" ? t("off_peak_rate") : t("base_fare")}
            </span>
          </div>

          {/* Bus Results List */}
          {searched && (
            <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px", minHeight: "100px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "0.5px solid var(--border)", paddingBottom: "8px" }}>
                <h3 className="section-title" style={{ fontSize: "14px" }}>{t("available_fleet_schedules")}</h3>
                <div style={{ display: "flex", gap: "5px" }}>
                  {[("fastest"), ("cheapest"), ("fewest")].map(pref => (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => setSortPreference(pref)}
                      style={{
                        fontSize: "10px",
                        padding: "3px 8px",
                        borderRadius: "100px",
                        border: sortPreference === pref ? "none" : "0.5px solid var(--border)",
                        background: sortPreference === pref ? "var(--ksrtc-red)" : "var(--surface-2)",
                        color: sortPreference === pref ? "#fff" : "var(--text-muted)",
                        cursor: "pointer",
                        fontWeight: sortPreference === pref ? 700 : 400
                      }}
                    >
                      {pref === "fastest" ? "💨 Fastest" : pref === "cheapest" ? "💸 Cheapest" : "🛞 Fewest Stops"}
                    </button>
                  ))}
                </div>
              </div>
              {buses.filter(bus => {
                if (!canBoardBus(bus)) return false;
                if (selectedBusType === "All") return true;
                if (selectedBusType === "SWIFT") return bus.fleet.swift;
                if (selectedBusType === "Sleeper") return bus.fleet.layout.toLowerCase().includes("sleeper") || bus.fleet.name.toLowerCase().includes("sleeper");
                if (selectedBusType === "Super Fast") return bus.fleet.name.toLowerCase().includes("super fast") || bus.fleet.id.includes("super_fast");
                if (selectedBusType === "Ordinary") return bus.fleet.id === "ordinary";
                return true;
              }).length === 0 ? (
                <div style={{ textAlign: "center", color: "var(--text-muted)", padding: "20px" }}>{t("no_boardable_buses")}</div>
              ) : (
                buses.filter(bus => {
                  if (!canBoardBus(bus)) return false;
                  if (selectedBusType === "All") return true;
                  if (selectedBusType === "SWIFT") return bus.fleet.swift;
                  if (selectedBusType === "Sleeper") return bus.fleet.layout.toLowerCase().includes("sleeper") || bus.fleet.name.toLowerCase().includes("sleeper");
                  if (selectedBusType === "Super Fast") return bus.fleet.name.toLowerCase().includes("super fast") || bus.fleet.id.includes("super_fast");
                  if (selectedBusType === "Ordinary") return bus.fleet.id === "ordinary";
                  return true;
                }).sort((a, b) => {
                  if (sortPreference === "cheapest") return a.fare - b.fare;
                  if (sortPreference === "fewest") return (b.fleet.speedMin || 40) - (a.fleet.speedMin || 40); // faster buses = fewer stops
                  return a.duration - b.duration; // fastest = default
                }).map((bus) => (
                  <div
                    key={bus.id}
                    className="ksrtc-card card-level-1"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                      borderLeft: bus.fleet.swift ? "3px solid #C62828" : "3px solid var(--border)",
                      borderTopLeftRadius: 0,
                      borderBottomLeftRadius: 0
                    }}
                  >
                    {/* Row 1: Bus badge + Reg no */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        padding: "2px 8px",
                        borderRadius: "var(--radius-pill)",
                        backgroundColor: bus.fleet.swift ? "rgba(198,40,40,0.10)" : "var(--surface-2)",
                        color: bus.fleet.swift ? "#C62828" : "var(--text-muted)",
                        border: bus.fleet.swift ? "0.5px solid rgba(198,40,40,0.3)" : "0.5px solid var(--border-muted)"
                      }}>
                        {bus.fleet.swift ? "✨ SWIFT " : ""}{bus.fleet.name.toUpperCase()}
                      </span>
                      <span className="font-mono" style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                        {bus.busNumber}
                      </span>
                    </div>

                    {/* Row 2: Route times */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ textAlign: "left" }}>
                        <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text-primary)" }}>{origin?.name ?? "Origin"}</div>
                        <div className="font-mono" style={{ fontSize: "12px", color: "var(--ksrtc-red)", marginTop: "2px" }}>{bus.depTime}</div>
                      </div>

                      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", margin: "0 12px" }}>
                        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                          {Math.floor(bus.duration / 60)}h {bus.duration % 60}m
                        </div>
                        <div style={{ width: "100%", borderTop: "1px dashed var(--border-muted)", marginTop: "4px" }} />
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--text-primary)" }}>{destination?.name ?? "Destination"}</div>
                        <div className="font-mono" style={{ fontSize: "12px", color: "var(--ksrtc-red)", marginTop: "2px" }}>{bus.arrTime}</div>
                      </div>
                    </div>

                    {bus.isSurge && (
                      <div style={{ backgroundColor: "rgba(198,40,40,0.06)", padding: "4px 8px", borderRadius: "4px", border: "0.5px solid rgba(198,40,40,0.15)", marginTop: "4px" }}>
                        <marquee scrollamount="3" style={{ fontSize: "10px", color: "var(--ksrtc-red)", fontWeight: "bold", display: "block" }}>
                          ⚠️ AI-Optimized Dynamic Pricing Active — Fares adjusted dynamically due to low seat count ({bus.seatsAvailable} remaining)
                        </marquee>
                      </div>
                    )}

                    {/* Row 3: Meta & booking */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "0.5px solid var(--border-muted)", paddingTop: "8px", marginTop: "4px" }}>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                        <span style={{ display: "inline-block", width: "6px", height: "6px", backgroundColor: bus.seatsAvailable === 0 ? "var(--ksrtc-red)" : "#30D158", borderRadius: "50%" }} />
                        <span style={{ fontSize: "12px", color: bus.seatsAvailable === 0 ? "var(--ksrtc-red)" : "#30D158" }}>{bus.seatsAvailable === 0 ? "Full" : `${bus.seatsAvailable} seats`}</span>

                        <span style={{
                          fontSize: "10px",
                          padding: "1px 6px",
                          borderRadius: "4px",
                          backgroundColor: farePolicy.type === "Peak"
                            ? "rgba(198,40,40,0.10)"
                            : farePolicy.type === "Off-Peak"
                              ? "rgba(48,209,88,0.10)"
                              : "var(--surface-2)",
                          color: farePolicy.type === "Peak"
                            ? "#C62828"
                            : farePolicy.type === "Off-Peak"
                              ? "#30D158"
                              : "var(--text-muted)"
                        }}>
                          {farePolicy.type}
                        </span>

                        <span style={{
                          fontSize: "10px",
                          padding: "1.5px 6px",
                          borderRadius: "4px",
                          backgroundColor: "rgba(48,209,88,0.12)",
                          color: "#30D158",
                          border: "0.5px solid rgba(48,209,88,0.3)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px"
                        }}>
                          🌱 {bus.co2Saved} kg Saved
                        </span>

                        {bus.isSurge && (
                          <span style={{
                            fontSize: "10px",
                            padding: "1.5px 6px",
                            borderRadius: "4px",
                            backgroundColor: "rgba(198,40,40,0.12)",
                            color: "var(--ksrtc-red)",
                            border: "0.5px solid rgba(198,40,40,0.3)",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontWeight: "bold"
                          }}>
                            🔥 AI Surge (+15%)
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="font-mono" style={{ fontSize: "16px", fontWeight: 700, color: "var(--ksrtc-red)" }}>
                          ₹{bus.fare}
                        </span>
                        <button
                          className="btn-gold"
                          style={{ height: "36px", padding: "0 12px", width: "auto", fontSize: "12px" }}
                          onClick={() => {
                            setLiveTrackingBus({
                              ...bus,
                              origin: origin.name,
                              originMl: origin.nameMl,
                              originLat: origin.lat,
                              originLng: origin.lng,
                              destination: destination.name,
                              destinationMl: destination.nameMl,
                              destinationLat: destination.lat,
                              destinationLng: destination.lng
                            });
                          }}
                        >
                          {t("track")}
                        </button>
                        {bus.seatsAvailable === 0 ? (
                          <button className="btn-secondary" style={{ height: "36px", padding: "0 12px", width: "auto", fontSize: "12px", borderColor: "var(--ksrtc-red)", color: "var(--ksrtc-red)", fontWeight: "bold" }} onClick={() => handleJoinWaitlistClick(bus)}>
                            WAITLIST
                          </button>
                        ) : (
                          <button className="btn-primary" style={{ height: "36px", padding: "0 16px", width: "auto", fontSize: "12px" }} onClick={() => selectBus(bus)}>
                            BOOK
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Route Map Strip displayed below results list */}
              {origin && destination && (
                <div className="ksrtc-card card-level-1" style={{ padding: "8px", marginTop: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 8px 8px 8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-secondary)" }}>{t("route_map")}</span>
                    <span style={{ fontSize: "12px", color: "var(--ksrtc-red)", fontFamily: "var(--font-mono)", fontWeight: "bold" }}>
                      {distanceKm || calculateDistanceKm(origin, destination)} km | ~{Math.floor((durationMin || Math.round((calculateDistanceKm(origin, destination) / 55) * 60)) / 60)}h {(durationMin || Math.round((calculateDistanceKm(origin, destination) / 55) * 60)) % 60}m
                    </span>
                  </div>
                  <KSRTCMap
                    height="200px"
                    routeColor="#FFD600"
                    routePoints={routePolyline || []}
                    depots={[origin, destination]}
                    center={{ lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 }}
                    zoom={8}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}

      {(!userLocation || locationStatus === 'denied') && (
        <LocationSelector onSelect={handleSelectLocation} onRetryGeolocation={handleRetryGeo} onUseIP={handleUseIP} />
      )}

      {bookingStep === "seats" && selectedBus && (
        <div className="ksrtc-card card-level-3" style={{ display: "flex", flexDirection: "column", gap: "12px", position: "relative" }}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "0.5px solid var(--border)", paddingBottom: "8px", paddingRight: "80px" }}>
            <div>
              <h3 className="section-title">Seat Configuration</h3>
              <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{selectedBus.fleet.name}</span>
            </div>
          </div>

          {selectedBus.isSurge && (
            <div style={{ backgroundColor: "rgba(198,40,40,0.06)", padding: "4px 8px", borderRadius: "4px", border: "0.5px solid rgba(198,40,40,0.15)", margin: "0" }}>
              <marquee scrollamount="3" style={{ fontSize: "10px", color: "var(--ksrtc-red)", fontWeight: "bold", display: "block" }}>
                ⚠️ AI-Optimized Dynamic Pricing Active — 🔥 AI Surge (+15%) has been applied due to low seat count ({selectedBus.seatsAvailable} remaining)
              </marquee>
            </div>
          )}

          {/* Floating Hold Timer */}
          <div style={{ position: "absolute", top: "12px", right: "12px", width: "72px", height: "72px" }}>
            <svg width="72" height="72" viewBox="0 0 72 72">
              <circle cx="36" cy="36" r="30" fill="none" stroke="var(--border-muted)" strokeWidth="4" />
              <circle
                cx="36"
                cy="36"
                r="30"
                fill="none"
                stroke="#C62828"
                strokeWidth="4"
                strokeDasharray={2 * Math.PI * 30}
                strokeDashoffset={2 * Math.PI * 30 * (1 - holdTime / 300)}
                strokeLinecap="round"
                transform="rotate(-90 36 36)"
                style={{ transition: "stroke-dashoffset 1s linear" }}
              />
            </svg>
            <div style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              fontWeight: "bold",
              color: "var(--ksrtc-red)"
            }}>
              {Math.floor(holdTime / 60)}:{(holdTime % 60).toString().padStart(2, "0")}
            </div>
          </div>

          {/* Seat Grid Layout */}
          {(() => {
            const busLayout = selectedBus.fleet.layout || "2+2";
            const capacity = selectedBus.fleet.capacity || 50;

            let gridTemplateColumns = "repeat(4, 36px)";
            let gap = "10px 14px";
            let numCols = 4;
            let aisleCol = 2; // 1-indexed

            if (busLayout === "2+1") {
              gridTemplateColumns = "repeat(3, 40px)";
              gap = "12px 18px";
              numCols = 3;
              aisleCol = 2;
            } else if (busLayout === "2+2") {
              gridTemplateColumns = "repeat(4, 36px)";
              gap = "10px 14px";
              numCols = 4;
              aisleCol = 2;
            } else if (busLayout === "2+3") {
              gridTemplateColumns = "repeat(5, 32px)";
              gap = "10px 10px";
              numCols = 5;
              aisleCol = 2;
            } else if (busLayout === "3+2") {
              gridTemplateColumns = "repeat(5, 32px)";
              gap = "10px 10px";
              numCols = 5;
              aisleCol = 3;
            }

            const isSleeper = busLayout === "2+1";

            return (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", alignItems: "center", backgroundColor: "rgba(0,0,0,0.1)", padding: "16px 12px", borderRadius: "var(--radius-md)" }}>
                  <div style={{ alignSelf: "flex-end", width: "32px", height: "32px", border: "1px solid var(--border)", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "9px", color: "var(--text-muted)", marginBottom: "12px" }}>
                    Wheel
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns, gap, justifyContent: "center" }}>
                    {Array.from({ length: capacity }, (_, index) => {
                      const seatNo = index + 1;
                      const isBooked = [3, 4, 12, 19, 28, 33, 42, 45, 48].includes(seatNo);
                      const isLadies = [5, 6, 9, 10, 13, 14].includes(seatNo);
                      const isGents = [17, 18, 21, 22, 25, 26].includes(seatNo);
                      const isDisabled = [1, 2].includes(seatNo);
                      const isSelected = selectedSeats.includes(seatNo);

                      // Styling based on mode
                      let seatStyle = {};
                      let seatLabel = seatNo.toString();

                      if (theme === "dark") {
                        if (isSelected) {
                          seatStyle = { backgroundColor: "#C62828", borderColor: "#C62828", color: "#FFFFFF", boxShadow: "0 0 0 2px rgba(198,40,40,0.4)" };
                        } else if (isBooked) {
                          seatStyle = { backgroundColor: "#1C1C1E", borderColor: "var(--carbon-600)", opacity: 0.4, cursor: "not-allowed", position: "relative" };
                        } else if (isLadies) {
                          seatStyle = { backgroundColor: "rgba(198,40,40,0.20)", borderColor: "rgba(198,40,40,0.50)", color: "#EF9A9A" };
                          seatLabel = `${seatNo}♀`;
                        } else if (isGents) {
                          seatStyle = { backgroundColor: "rgba(10,132,255,0.15)", borderColor: "rgba(10,132,255,0.40)", color: "#64B5F6" };
                          seatLabel = `${seatNo}♂`;
                        } else if (isDisabled) {
                          seatStyle = { backgroundColor: "rgba(48,209,88,0.12)", borderColor: "rgba(48,209,88,0.35)", color: "#34C759" };
                          seatLabel = `${seatNo}♿`;
                        } else {
                          seatStyle = { backgroundColor: "#2C2C2E", borderColor: "var(--carbon-500)", color: "rgba(255,255,255,0.35)" };
                        }
                      } else {
                        if (isSelected) {
                          seatStyle = { backgroundColor: "#C62828", borderColor: "#C62828", color: "#FFFFFF" };
                        } else if (isBooked) {
                          seatStyle = { backgroundColor: "#F2F2F7", borderColor: "var(--white-200)", opacity: 0.5, cursor: "not-allowed", position: "relative" };
                        } else if (isLadies) {
                          seatStyle = { backgroundColor: "#FFEBEE", borderColor: "#EF9A9A", color: "#C62828" };
                          seatLabel = `${seatNo}♀`;
                        } else if (isGents) {
                          seatStyle = { backgroundColor: "#E3F2FD", borderColor: "#90CAF9", color: "#1565C0" };
                          seatLabel = `${seatNo}♂`;
                        } else if (isDisabled) {
                          seatStyle = { backgroundColor: "#E8F5E9", borderColor: "#A5D6A7", color: "#2E7D32" };
                          seatLabel = `${seatNo}♿`;
                        } else {
                          seatStyle = { backgroundColor: "#F2F2F7", borderColor: "var(--white-300)", color: "var(--white-400)" };
                        }
                      }

                      const isAisleRight = (index % numCols) === (aisleCol - 1);

                      return (
                        <React.Fragment key={seatNo}>
                          <button
                            type="button"
                            disabled={isBooked}
                            onClick={() => handleSeatClick(seatNo)}
                            className={isSelected ? "seat-selected-bounce" : ""}
                            style={{
                              width: isSleeper ? "40px" : "36px",
                              height: isSleeper ? "56px" : "36px",
                              borderRadius: "6px",
                              border: "0.5px solid",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "10px",
                              fontWeight: "bold",
                              cursor: isBooked ? "not-allowed" : "pointer",
                              marginRight: isAisleRight ? "24px" : "0",
                              transition: "all 180ms ease",
                              padding: isSleeper ? "4px 2px" : "0",
                              ...seatStyle
                            }}
                          >
                            {isBooked ? (
                              <svg viewBox="0 0 36 36" style={{ position: "absolute", width: "100%", height: "100%", top: 0, left: 0 }}>
                                <line x1="0" y1="36" x2="36" y2="0" stroke={theme === "dark" ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.15)"} strokeWidth="1.5" />
                              </svg>
                            ) : (
                              <>
                                {isSleeper && (
                                  <div style={{
                                    width: "30px",
                                    height: "8px",
                                    backgroundColor: isSelected ? "rgba(255,255,255,0.4)" : (theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"),
                                    borderRadius: "2px",
                                    marginBottom: "4px",
                                    border: "0.5px solid rgba(0,0,0,0.05)"
                                  }} />
                                )}
                                <span style={{ flex: 1, display: "flex", alignItems: "center" }}>{seatLabel}</span>
                              </>
                            )}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                <div style={{ fontSize: "12px", color: "var(--text-secondary)", display: "flex", justifyContent: "space-between", padding: "4px" }}>
                  <div>Selected: <span className="font-mono" style={{ color: "var(--text-primary)", fontWeight: "bold" }}>{selectedSeats.join(", ") || "None"}</span></div>
                  <div>Total: <span className="font-mono" style={{ color: "var(--ksrtc-red)", fontWeight: "bold" }}>₹{selectedBus.fare * selectedSeats.length}</span></div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button className="btn-secondary" style={{ flex: 1 }} onClick={() => setBookingStep("search")}>
                    Back
                  </button>
                  <button className="btn-primary" style={{ flex: 1 }} disabled={selectedSeats.length === 0} onClick={handleConfirmSeats}>
                    Confirm
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Passenger Details Form */}
      {bookingStep === "details" && selectedBus && (
        <div className="ksrtc-card">
          <h3 style={{ fontSize: "14px", marginBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "6px" }}>Passenger Manifest Details</h3>

          {selectedBus.isSurge && (
            <div style={{ backgroundColor: "rgba(198,40,40,0.06)", padding: "4px 8px", borderRadius: "4px", border: "0.5px solid rgba(198,40,40,0.15)", marginBottom: "12px" }}>
              <marquee scrollamount="3" style={{ fontSize: "10px", color: "var(--ksrtc-red)", fontWeight: "bold", display: "block" }}>
                ⚠️ AI-Optimized Dynamic Pricing Active — 🔥 AI Surge (+15%) has been applied due to low seat count ({selectedBus.seatsAvailable} remaining)
              </marquee>
            </div>
          )}

          <form onSubmit={handleBookSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("passenger_name")}</label>
              <input
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder="Enter traveler full name"
                style={{ width: "100%", backgroundColor: "var(--surface-2)", color: "var(--text-primary)" }}
              />
            </div>

            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>Phone Number</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={passengerPhone}
                onChange={(e) => setPassengerPhone(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 10-digit phone number"
                pattern="[0-9]{10}"
                style={{ width: "100%", backgroundColor: "var(--surface-2)", color: "var(--text-primary)" }}
              />
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("age")}</label>
                <input
                  type="number"
                  required
                  value={passengerAge}
                  onChange={(e) => setPassengerAge(e.target.value)}
                  placeholder="Age"
                  style={{ width: "100%", backgroundColor: "var(--surface-2)", color: "var(--text-primary)" }}
                />
              </div>

              <div style={{ flex: 1 }}>
                <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("gender")}</label>
                <select
                  value={passengerGender}
                  onChange={(e) => setPassengerGender(e.target.value)}
                  style={{ width: "100%", backgroundColor: "var(--surface-2)", color: "var(--text-primary)" }}
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ fontSize: "11px", color: "var(--text-muted)" }}>{t("concession")}</label>
              <select
                value={concessionType}
                onChange={(e) => setConcessionType(e.target.value)}
                style={{ width: "100%", backgroundColor: "var(--surface-2)", color: "var(--text-primary)" }}
              >
                <option value="None">None (General public)</option>
                <option value="School">School Concession (75% off - Ordinary only)</option>
                <option value="College">College Concession (50% off - Ordinary/FP only)</option>
                <option value="BPL">BPL Concession Waiver (100% off - Ordinary only)</option>
              </select>
              {concessionType === "School" && selectedBus.fleet.id !== "ordinary" && (
                <div style={{ color: "var(--ksrtc-red)", fontSize: "11px", marginTop: "4px" }}>
                  ⚠️ School concession is only applicable on Ordinary buses. Full fare will be charged.
                </div>
              )}
              {concessionType === "BPL" && selectedBus.fleet.id !== "ordinary" && (
                <div style={{ color: "var(--ksrtc-red)", fontSize: "11px", marginTop: "4px" }}>
                  ⚠️ BPL waiver is only applicable on Ordinary buses. Full fare will be charged.
                </div>
              )}
              {concessionType === "College" && selectedBus.fleet.id !== "ordinary" && selectedBus.fleet.id !== "fast_passenger" && (
                <div style={{ color: "var(--ksrtc-red)", fontSize: "11px", marginTop: "4px" }}>
                  ⚠️ College concession is only applicable on Ordinary and Fast Passenger buses. Full fare will be charged.
                </div>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px", margin: "6px 0 10px 0" }}>
              <input
                type="checkbox"
                id="passengerDisabled"
                checked={passengerDisabled}
                onChange={(e) => setPassengerDisabled(e.target.checked)}
                style={{ width: "auto", margin: 0, cursor: "pointer", accentColor: "var(--ksrtc-red)" }}
              />
              <label htmlFor="passengerDisabled" style={{ fontSize: "12px", color: "var(--text-secondary)", cursor: "pointer" }}>
                Passenger has physical disability (♿)
              </label>
            </div>

            <div style={{ margin: "6px 0", borderTop: "1px dashed rgba(255,255,255,0.1)", paddingTop: "8px", fontSize: "13px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "4px" }}>
                <span>Seats Booking:</span>
                <span className="font-mono">{selectedSeats.length} × ₹{selectedBus.fare}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold" }}>
                <span>Grand Total:</span>
                {(() => {
                  let rate = 0;
                  if (concessionType === "School" && selectedBus.fleet.id === "ordinary") rate = 0.75;
                  else if (concessionType === "College" && (selectedBus.fleet.id === "ordinary" || selectedBus.fleet.id === "fast_passenger")) rate = 0.50;
                  else if (concessionType === "BPL" && selectedBus.fleet.id === "ordinary") rate = 1.00;

                  return (
                    <span className="font-mono" style={{ color: "var(--ksrtc-red)" }}>
                      ₹{Math.round((selectedBus.fare * selectedSeats.length) * (1 - rate))}
                    </span>
                  );
                })()}
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setBookingStep("seats")}>
                Back
              </button>
              <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                Pay & Generate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Ticket QR Page */}
      {bookingStep === "ticket" && generatedTicket && (
        <div style={{
          display: "flex",
          flexDirection: "column",
          border: "1px solid #FFD600",
          borderRadius: "var(--radius-xl)",
          overflow: "hidden",
          backgroundColor: "var(--surface-1)"
        }}>
          {/* Top Section */}
          <div style={{
            background: "linear-gradient(135deg, #C62828, #8B0000)",
            height: "80px",
            padding: "12px 16px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <svg width="18" height="18" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#FFFFFF" strokeWidth="8" />
                  <path d="M68,52 C71,48 75,50 79,53 C81,54 82,59 81,63 C79,68 75,70 71,67 C69,65 68,59 68,52 Z M45,60 C41,64 34,64 30,56 C28,52 26,40 34,32 C42,24 54,28 58,36 C60,40 62,48 58,54 C54,60 50,58 45,60 Z M26,44 C22,44 18,48 18,52 C18,58 22,60 23,58 C25,56 26,45 26,44 Z" fill="#FFFFFF" />
                </svg>
                <span style={{ color: "#FFFFFF", fontSize: "11px", fontWeight: "900", letterSpacing: "0.05em" }}>KSRTC</span>
              </div>
              <span style={{
                fontSize: "10px",
                color: "#FFFFFF",
                border: "0.5px solid rgba(255,255,255,0.4)",
                padding: "1px 6px",
                borderRadius: "var(--radius-pill)"
              }}>
                {generatedTicket.busName}
              </span>
            </div>
            <div style={{ color: "#FFFFFF", fontFamily: "var(--font-body)", fontWeight: 700, fontSize: "15px" }}>
              {generatedTicket.origin.toUpperCase()} &rarr; {generatedTicket.destination.toUpperCase()}
            </div>
          </div>

          {/* Perforated Separator */}
          <div style={{ position: "relative", height: "16px", backgroundColor: "var(--surface-1)", display: "flex", alignItems: "center" }}>
            {/* Left punched hole */}
            <div style={{
              position: "absolute",
              left: "-8px",
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              backgroundColor: "var(--page-bg)",
              borderRight: "1px solid #FFD600",
              zIndex: 5
            }} />
            {/* Right punched hole */}
            <div style={{
              position: "absolute",
              right: "-8px",
              width: "16px",
              height: "16px",
              borderRadius: "50%",
              backgroundColor: "var(--page-bg)",
              borderLeft: "1px solid #FFD600",
              zIndex: 5
            }} />
            {/* Perforation dotted line */}
            <div style={{
              width: "100%",
              borderBottom: "1.5px dashed #FFD600",
              opacity: 0.8
            }} />
          </div>

          {/* Bottom Section */}
          <div style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px", backgroundColor: "var(--surface-1)" }}>
            <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
              {/* QR Code */}
              <div style={{ flexShrink: 0, border: "1px solid var(--border)", padding: "4px", borderRadius: "8px", backgroundColor: "#ffffff" }}>
                <img src={qrCodeUrl} alt="Ticket QR Code" style={{ width: "100px", height: "100px", display: "block" }} />
              </div>

              {/* Details */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "4px", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "var(--ksrtc-red)" }}>PNR: {generatedTicket.pnr}</div>
                <div>PASSENGERS: {generatedTicket.passengerCount}</div>
                <div>PASS: {generatedTicket.passenger} ({generatedTicket.age})</div>
                {generatedTicket.phone && <div>PASSENGER NO.: {generatedTicket.phone}</div>}
                {generatedTicket.busNumber && <div>BUS REG NO: {generatedTicket.busNumber}</div>}
                <div>SEAT: {generatedTicket.seats}</div>
                <div>DATE: {generatedTicket.date}</div>
                <div>TIME: {generatedTicket.time}</div>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "var(--text-primary)" }}>FARE: ₹{generatedTicket.fare}</div>
              </div>
            </div>

            {/* Eco Impact display */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px",
              borderRadius: "8px",
              backgroundColor: "rgba(48,209,88,0.08)",
              border: "0.5px dashed rgba(48,209,88,0.4)",
              color: "#30D158",
              fontSize: "12px",
              fontWeight: 500,
              justifyContent: "center"
            }}>
              🌱 Eco-Impact: +{generatedTicket.co2Saved} kg CO₂ Saved!
            </div>

            {/* Buttons */}
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button className="btn-secondary" style={{ flex: "1 1 100%", height: "40px", fontSize: "12px" }} onClick={() => {
                setLiveTrackingBus({
                  id: generatedTicket.busId,
                  pnr: generatedTicket.pnr,
                  origin: generatedTicket.origin,
                  destination: generatedTicket.destination,
                  fleet: { name: generatedTicket.busName, speedMin: generatedTicket.speed - 5, speedMax: generatedTicket.speed + 5 },
                  depTime: generatedTicket.time,
                  fare: generatedTicket.fare,
                  waypoints: generatedTicket.waypoints
                });
                setActiveTab("track");
              }}>
                {t("track_live_bus")}
              </button>
              <button className="btn-ghost-chip" style={{ flex: "1 1 calc(50% - 4px)", height: "40px", borderRadius: "var(--radius-md)", fontSize: "12px" }} onClick={() => {
                const shareText = `🎟️ KSRTC Digital Ticket Pass\nPNR: ${generatedTicket.pnr}\nPassenger: ${generatedTicket.passenger}\nSeats: ${generatedTicket.seats}\nRoute: ${generatedTicket.origin} → ${generatedTicket.destination}\nDate: ${generatedTicket.date} ${generatedTicket.time}\n🌱 Eco-Impact: +${generatedTicket.co2Saved}kg CO₂ Saved!`;
                if (navigator.share) {
                  navigator.share({
                    title: `KSRTC Ticket PNR ${generatedTicket.pnr}`,
                    text: shareText,
                    url: window.location.href
                  }).catch(() => {
                    navigator.clipboard.writeText(shareText)
                      .then(() => alert(`🎟️ Ticket PNR ${generatedTicket.pnr} copied to clipboard!`))
                      .catch(() => alert(`PNR: ${generatedTicket.pnr}`));
                  });
                } else {
                  navigator.clipboard.writeText(shareText)
                    .then(() => alert(`🎟️ Ticket PNR ${generatedTicket.pnr} copied to clipboard!`))
                    .catch(() => alert(`PNR: ${generatedTicket.pnr}`));
                }
              }}>
                Share Pass
              </button>
              <button className="btn-primary" style={{ flex: "1 1 calc(50% - 4px)", height: "40px", fontSize: "12px", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px" }} onClick={() => {
                const ticket = generatedTicket;
                const printWin = window.open("", "_blank");
                if (!printWin) { alert("Please allow popups to download PDF"); return; }
                printWin.document.write(`<!DOCTYPE html><html><head><title>KSRTC Ticket ${ticket.pnr}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&display=swap');
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Inter',sans-serif;background:#f5f5f5;display:flex;justify-content:center;padding:40px 20px}
  .ticket{background:#fff;width:500px;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.12)}
  .header{background:#C62828;color:#fff;padding:24px;text-align:center}
  .header h1{font-size:18px;font-weight:900;letter-spacing:0.1em}
  .header p{font-size:11px;margin-top:4px;opacity:0.85;letter-spacing:0.15em}
  .body{padding:24px}
  .route{display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:20px;padding-bottom:16px;border-bottom:1px dashed #ddd}
  .route .city{font-size:16px;font-weight:700;text-transform:uppercase}
  .route .arrow{font-size:20px;color:#C62828}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px 24px;margin-bottom:20px}
  .field label{font-size:9px;color:#999;letter-spacing:0.08em;text-transform:uppercase;display:block;margin-bottom:2px}
  .field value{font-size:13px;font-weight:600;color:#222;display:block}
  .qr-section{text-align:center;padding:20px;border-top:1px dashed #ddd;margin-top:8px}
  .qr-section img{width:120px;height:120px}
  .qr-section .pnr{font-size:15px;font-weight:900;color:#C62828;margin-top:8px}
  .eco{background:#E8F5E9;color:#2E7D32;text-align:center;padding:10px;font-size:11px;font-weight:600;border-radius:8px;margin-top:12px}
  .footer{background:#fafafa;text-align:center;padding:16px;font-size:9px;color:#999;border-top:1px solid #eee}
  @media print{body{background:#fff;padding:0}.ticket{box-shadow:none;width:100%}}
</style></head><body>
<div class="ticket">
  <div class="header">
    <h1>KERALA STATE ROAD TRANSPORT CORPORATION</h1>
    <p>PASSENGER STATUS CERTIFICATE</p>
  </div>
  <div class="body">
    <div class="route">
      <span class="city">${ticket.origin}</span>
      <span class="arrow">→</span>
      <span class="city">${ticket.destination}</span>
    </div>
    <div class="grid">
      <div class="field"><label>Passenger Name</label><value>${ticket.passenger}</value></div>
      <div class="field"><label>Phone Number</label><value>${ticket.phone || 'N/A'}</value></div>
      <div class="field"><label>Bus Name</label><value>${ticket.busName}</value></div>
      <div class="field"><label>Bus Number</label><value>${ticket.busNumber || 'KL-15-XXXX'}</value></div>
      <div class="field"><label>Travel Date</label><value>${ticket.date}</value></div>
      <div class="field"><label>Departure Time</label><value>${ticket.time}</value></div>
      <div class="field"><label>Seats</label><value>${ticket.seats}</value></div>
      <div class="field"><label>Amount Paid</label><value>₹${ticket.fare}</value></div>
    </div>
    <div class="qr-section">
      <img src="${qrCodeUrl}" alt="QR Code" />
      <div class="pnr">PNR: ${ticket.pnr}</div>
    </div>
    <div class="eco">🌱 Eco-Impact: +${ticket.co2Saved} kg CO₂ Saved!</div>
  </div>
  <div class="footer">
    This is a digitally generated Passenger Status Certificate from KSRTC AI Connect.<br/>
    Valid as official travel document when accompanied by a Government ID. Issued: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
  </div>
</div>
<script>setTimeout(()=>window.print(),500)<\/script>
</body></html>`);
                printWin.document.close();
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "2px" }}>
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Download PDF
              </button>
            </div>

            <button className="btn-secondary" style={{ width: "100%", padding: "8px", height: "36px", fontSize: "12px" }} onClick={() => setBookingStep("search")}>
              Book Another Ticket
            </button>
          </div>
        </div>
      )}

      {showWaitlistModal && waitlistedBus && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
          padding: "16px"
        }}>
          <div className="ksrtc-card card-level-3" style={{ width: "100%", maxWidth: "360px", padding: "20px", position: "relative", border: "1px solid var(--border)" }}>
            <button
              onClick={() => { setShowWaitlistModal(false); setWaitlistedBus(null); }}
              style={{
                position: "absolute",
                top: "12px",
                right: "12px",
                background: "none",
                border: "none",
                color: "var(--text-muted)",
                fontSize: "20px",
                cursor: "pointer"
              }}
            >
              &times;
            </button>
            <h3 style={{ fontSize: "16px", color: "var(--ksrtc-red)", fontWeight: "bold", marginBottom: "8px" }}>
              Join Waiting List
            </h3>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginBottom: "16px" }}>
              {waitlistedBus.fleet.name} • {waitlistedBus.depTime} • {origin.name} &rarr; {destination.name}
            </p>
            <form onSubmit={handleConfirmWaitlist} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px", display: "block" }}>Passenger Name</label>
                <input
                  type="text"
                  name="waitlistName"
                  required
                  placeholder="Enter passenger name"
                  style={{ width: "100%", height: "40px", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", backgroundColor: "var(--surface-2)", color: "var(--text-primary)", outline: "none" }}
                />
              </div>
              <div>
                <label style={{ fontSize: "11px", color: "var(--text-muted)", marginBottom: "4px", display: "block" }}>Mobile Number</label>
                <input
                  type="tel"
                  name="waitlistPhone"
                  required
                  placeholder="Enter 10-digit number"
                  style={{ width: "100%", height: "40px", border: "0.5px solid var(--border)", borderRadius: "var(--radius-md)", padding: "0 12px", backgroundColor: "var(--surface-2)", color: "var(--text-primary)", outline: "none" }}
                />
              </div>
              <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ flex: 1, height: "40px" }}
                  onClick={() => { setShowWaitlistModal(false); setWaitlistedBus(null); }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 1, height: "40px" }}
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
