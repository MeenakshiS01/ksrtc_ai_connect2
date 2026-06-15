import React, { useState, useEffect } from "react";
import { Utensils, Clock, ShoppingBag, CheckCircle, MapPin, Coffee } from "lucide-react";
import { useTranslation } from "../i18n";
import KSRTCMap, { DEFAULT_CENTER } from "./KSRTCMap";
import { computeDistance } from "../hooks/useKSRTCTracker";
import { useKSRTCTracker } from "../hooks/useKSRTCTracker";
import { DEPOT_LIST } from "../data/depots";

const FOOD_CUISINES = [
  { name: "Aryaas Veg Restaurant", nameShort: "Aryaas", nameMlShort: "ആര്യാസ്", nameHiShort: "आर्याज़", nameTaShort: "ஆர்யாஸ்", nameBnShort: "আর্যাস", cuisine: "Pure Vegetarian South Indian", menu: [
    { item: "Ghee Roast Dosa", price: 90 },
    { item: "Idly Sambar Set", price: 60 },
    { item: "Medu Vada (2 pcs)", price: 40 }
  ]},
  { name: "Indian Coffee House", nameShort: "Indian Coffee House", nameMlShort: "ഇണ്ട്യൻ കോഫി", nameHiShort: "इंडियन कॉफी", nameTaShort: "இந்தியன் காஃபி", nameBnShort: "ইন্ডিয়ান কফি", cuisine: "Traditional Cutlets & Coffee", menu: [
    { item: "Beetroot Veg Cutlet", price: 50 },
    { item: "Special ICH Filter Coffee", price: 25 },
    { item: "Poori Masala", price: 65 }
  ]},
  { name: "Halais Malabar Kitchen", nameShort: "Halais", nameMlShort: "ഹലൈസ്", nameHiShort: "हलेइस", nameTaShort: "ஹலைஸ்", nameBnShort: "হালাইস", cuisine: "Authentic Malabar Biriyani", menu: [
    { item: "Thalassery Chicken Biriyani", price: 180 },
    { item: "Neypathiri & Mutton Curry", price: 220 },
    { item: "Sulaimani Tea", price: 20 }
  ]}
];

const generateFoodPartners = (waypoints) => {
  if (!waypoints || waypoints.length === 0) return [];
  const partners = [];
  const candidateWaypoints = waypoints.length > 2 ? waypoints.slice(1, -1) : waypoints;
  
  candidateWaypoints.forEach((wp, idx) => {
    const cuisineTemplate = FOOD_CUISINES[idx % FOOD_CUISINES.length];
    partners.push({
      id: `partner-${wp.id || idx}-${idx}`,
      // English display name: place + restaurant short name
      name: `${wp.name} ${cuisineTemplate.nameShort || cuisineTemplate.name.split(" ")[0]}`,
      // localized display names combining depot localized name + localized restaurant short name
      nameMl: `${wp.nameMl || wp.name} ${cuisineTemplate.nameMlShort || (cuisineTemplate.nameShort || cuisineTemplate.name).split(" ")[0]}`,
      nameHi: `${wp.nameHi || wp.name} ${cuisineTemplate.nameHiShort || (cuisineTemplate.nameShort || cuisineTemplate.name).split(" ")[0]}`,
      nameTa: `${wp.nameTa || wp.name} ${cuisineTemplate.nameTaShort || (cuisineTemplate.nameShort || cuisineTemplate.name).split(" ")[0]}`,
      nameBn: `${wp.nameBn || wp.name} ${cuisineTemplate.nameBnShort || (cuisineTemplate.nameShort || cuisineTemplate.name).split(" ")[0]}`,
      originName: wp.name,
      cuisine: cuisineTemplate.cuisine,
      lat: wp.lat,
      lng: wp.lng,
      menu: cuisineTemplate.menu
    });
  });
  return partners;
};

export default function FoodStopMap({ activeBus }) {
  const { t, lang } = useTranslation();
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [cart, setCart] = useState([]);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  
  const defaultWaypoints = [
    DEPOT_LIST.find(d => d.id === "tvm_central"),
    DEPOT_LIST.find(d => d.id === "kollam"),
    DEPOT_LIST.find(d => d.id === "kottayam"),
    DEPOT_LIST.find(d => d.id === "ernakulam"),
    DEPOT_LIST.find(d => d.id === "thrissur")
  ].filter(Boolean);

  const routeWaypoints = activeBus && activeBus.waypoints && activeBus.waypoints.length > 0
    ? activeBus.waypoints
    : defaultWaypoints;

  const busSpeedKmph = activeBus && activeBus.fleet ? (activeBus.fleet.speedMin + activeBus.fleet.speedMax) / 2 : 65;

  // Track the simulated bus position on this screen too
  const { position } = useKSRTCTracker(routeWaypoints, busSpeedKmph, true);

  // Compute distances for each food stop from the bus
  const activePartners = React.useMemo(() => {
    const dynamicPartners = generateFoodPartners(routeWaypoints);
    return dynamicPartners.map((partner) => {
      let distanceM = 0;
      // Prefer user's own location when available, otherwise use bus position, then route origin
      if (userLocation) {
        distanceM = computeDistance(userLocation, partner);
      } else if (position) {
        distanceM = computeDistance(position, partner);
      } else {
        // Static distance approximate using route origin
        distanceM = computeDistance(routeWaypoints[0], partner);
      }
      const distanceKm = distanceM / 1000;
      
      // GPS lockout at 5km
      const isLockedOut = distanceKm <= 5.0;

      return {
        ...partner,
        distanceKm,
        isLockedOut
      };
    });
  }, [routeWaypoints, position, userLocation]);

  // try to get user's current location so restaurants can match person location
  useEffect(() => {
    let mounted = true;
    const handleSuccess = (pos) => {
      if (!mounted) return;
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    };
    const handleError = () => {
      // silently ignore - fallback to bus position
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(handleSuccess, handleError, { timeout: 5000 });
    }
    return () => { mounted = false; };
  }, []);

  const addToCart = (item) => {
    setCart((prev) => {
      const exists = prev.find(i => i.item === item.item);
      if (exists) {
        return prev.map(i => i.item === item.item ? { ...i, qty: i.qty + 1 } : i);
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const handlePlaceOrder = () => {
    if (cart.length === 0) return;
    setOrderPlaced(true);
    if (navigator.vibrate) {
      navigator.vibrate(100);
    }
    setTimeout(() => {
      setOrderPlaced(false);
      setCart([]);
      setSelectedPartner(null);
    }, 4000);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "16px", overflowY: "auto", gap: "16px" }}>
      <div>
        <h2 style={{ fontSize: "1.2rem", fontWeight: "700", marginBottom: "4px" }}>🚌 Food Delivery</h2>
        <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
          Pre-order hot local meals directly to your KSRTC seat. The ordering window closes automatically 5km before arrival (GPS lockout) so kitchens have sufficient prep and packing time.
        </p>
      </div>

      {/* Horizontal Map Strip */}
      <KSRTCMap
        height="160px"
        center={position || DEFAULT_CENTER}
        zoom={10}
        activeBus={{ position, bearing: 0, foodStops: activePartners }}
        routePoints={routeWaypoints}
        depots={routeWaypoints}
      />

      {/* Partners List */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <h3 style={{ fontSize: "13px", fontWeight: "700", color: "var(--ksrtc-red)", borderBottom: "1px solid var(--border)", paddingBottom: "6px", marginBottom: "6px" }}>
          Transit Restaurant Partners
        </h3>

        {activePartners.map((partner) => (
          <div key={partner.id} className="ksrtc-card card-level-1" style={{ display: "flex", flexDirection: "column", gap: "10px", border: "1px solid var(--border)", padding: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <span style={{ fontSize: "14px", fontWeight: "bold", display: "flex", alignItems: "center", gap: 6, color: "var(--text-primary)" }}>
                  <Coffee size={14} color="var(--ksrtc-red)" />
                  {partner.name}{lang !== "EN" && (
                    <span style={{ fontSize: "12px", marginLeft: 6, color: "var(--text-muted)" }}>
                      ({lang === "ML" ? partner.nameMl : lang === "HI" ? partner.nameHi : lang === "TA" ? partner.nameTa : lang === "BN" ? partner.nameBn : partner.originName})
                    </span>
                  )}
                </span>
                <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>{partner.cuisine}</span>
              </div>
              
              <div style={{ textAlign: "right" }}>
                <span className="font-mono" style={{ fontSize: "12px", display: "block", color: "var(--text-primary)" }}>
                  {partner.distanceKm.toFixed(1)} km away
                </span>
                {partner.isLockedOut ? (
                  <span style={{ fontSize: "10px", color: "var(--success)", fontWeight: "bold" }}>
                    Locked (Preparing Meal)
                  </span>
                ) : (
                  <span style={{ fontSize: "10px", color: "var(--warning)", fontWeight: "bold" }}>
                    Order Closes in {Math.max(0, partner.distanceKm - 5).toFixed(1)} km
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={() => setSelectedPartner(partner)}
              className="btn-secondary"
              disabled={partner.isLockedOut}
              style={{
                width: "100%",
                height: "36px",
                fontSize: "12px",
                opacity: partner.isLockedOut ? 0.5 : 1,
                cursor: partner.isLockedOut ? "not-allowed" : "pointer"
              }}
            >
              {partner.isLockedOut ? "GPS Locked (Bus too close)" : t("view_menu")}
            </button>
          </div>
        ))}
      </div>

      {/* Menu / Checkout Drawer */}
      {selectedPartner && (
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, zIndex: 100, borderTop: "2px solid var(--border)", borderTopLeftRadius: "16px", borderTopRightRadius: "16px" }} className="ksrtc-card card-level-2">
          <div style={{ padding: "16px", maxHeight: "350px", overflowY: "auto", position: "relative" }}>
            <button
              onClick={() => {
                setSelectedPartner(null);
                setCart([]);
              }}
              style={{ position: "absolute", top: 12, right: 12, background: "none", border: "none", color: "var(--text-muted)", fontSize: "18px", cursor: "pointer" }}
            >
              ×
            </button>

            <h3 style={{ fontSize: "14px", fontWeight: "700", color: "var(--ksrtc-red)", marginBottom: "12px" }}>
              {selectedPartner.name}{lang !== "EN" && (
                <span style={{ fontSize: "12px", marginLeft: 6, color: "var(--text-muted)" }}>
                  ({lang === "ML" ? selectedPartner.nameMl : lang === "HI" ? selectedPartner.nameHi : lang === "TA" ? selectedPartner.nameTa : lang === "BN" ? selectedPartner.nameBn : selectedPartner.originName})
                </span>
              )} Menu
            </h3>

            {orderPlaced ? (
              <div style={{ textAlign: "center", padding: "20px", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <CheckCircle size={40} color="var(--success)" />
                <h4 style={{ fontSize: "14px", fontWeight: "700", color: "var(--text-primary)" }}>Order Confirmed!</h4>
                <p style={{ fontSize: "11px", color: "var(--text-muted)" }}>
                  Kitchen is preparing your order. Food will be delivered at seat/depot stop.
                </p>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
                  {selectedPartner.menu.map((menuItem, idx) => (
                    <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--border-muted)", fontSize: "12px" }}>
                      <div>
                        <div style={{ color: "var(--text-primary)" }}>{menuItem.item}</div>
                        <div style={{ color: "var(--ksrtc-red)", fontWeight: "bold" }}>₹{menuItem.price}</div>
                      </div>
                      <button className="btn-primary" style={{ padding: "0 12px", height: "30px", fontSize: "11px", width: "auto" }} onClick={() => addToCart(menuItem)}>
                        + Add
                      </button>
                    </div>
                  ))}
                </div>

                {cart.length > 0 && (
                  <div style={{ borderTop: "1px dashed var(--border)", paddingTop: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "8px", color: "var(--text-secondary)" }}>
                      <span>Items ({cart.reduce((a, c) => a + c.qty, 0)}):</span>
                      <span className="font-mono" style={{ fontWeight: "bold", color: "var(--text-primary)" }}>₹{cart.reduce((a, c) => a + c.price * c.qty, 0)}</span>
                    </div>
                    <button className="btn-primary" style={{ width: "100%", height: "40px" }} onClick={handlePlaceOrder}>
                      <ShoppingBag size={14} style={{ marginRight: "6px" }} />
                      Confirm Order
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
