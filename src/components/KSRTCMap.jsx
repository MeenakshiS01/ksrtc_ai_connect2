import React, { useState, useEffect } from "react";
import { useTranslation } from "../i18n";
import { APIProvider, Map, Marker, InfoWindow, useMap } from "@vis.gl/react-google-maps";
import { AlertCircle } from "lucide-react";

export const MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#0D0D0D" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0D0D0D" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "rgba(255,255,255,0.7)" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#1C1C1E" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#0D0D0D" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#0F1F0F" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1C1C1E" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#0D0D0D" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#2C2C2E" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#C62828" }, { weight: 1.5 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0A1628" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "rgba(255,255,255,0.7)" }] }
];

export const LIGHT_MAP_STYLES = [
  { elementType: "geometry", stylers: [{ color: "#F2F2F7" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#FFFFFF" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#1C1C1E" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#E5E5EA" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#F2F2F7" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#D9EAD3" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#F2F2F7" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#E5E5EA" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#C62828" }, { weight: 1.5 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#C9E8F0" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#1C1C1E" }] }
];

export const DEFAULT_CENTER = { lat: 10.8505, lng: 76.2711 };

// Scaling function to project lat/lng coordinates onto a 2D SVG canvas
export function getSvgCoords(lat, lng, width = 360, height = 300) {
  const swLat = 8.0776;
  const swLng = 74.8523;
  const neLat = 12.7958;
  const neLng = 77.4165;
  
  const x = ((lng - swLng) / (neLng - swLng)) * width;
  const y = height - ((lat - swLat) / (neLat - swLat)) * height;
  return { x, y };
}

const MAJOR_DEPOT_IDS = new Set([
  "tvm_central", "kollam", "pathanamthitta", "alappuzha", "kottayam",
  "munnar", "ernakulam", "thrissur", "palakkad", "malappuram",
  "kozhikode", "kalpetta", "kannur", "kasaragod", "bengaluru"
]);

// Fallback interactive SVG map representing Kerala transit infrastructure
export function SVGFallbackMap({
  height = "220px",
  routePoints = [],
  depots = [],
  activeBus = null,
  onClickDepot,
  isDark = false,
  routeColor = "#C62828",
  originId = null,
  destinationId = null,
  highlightedDepotIds = [],
  buses = []
}) {
  const width = 360;
  const hPx = parseInt(height);
  const [toastVisible, setToastVisible] = useState(true);

  const { lang } = useTranslation();

  // Detailed boundary coordinate list of Kerala (coast + east border)
  const detailedKeralaBorder = [
    // Coastline from North to South
    { lat: 12.72, lng: 74.87 },
    { lat: 12.50, lng: 74.96 },
    { lat: 12.30, lng: 75.08 },
    { lat: 12.10, lng: 75.18 },
    { lat: 11.88, lng: 75.34 },
    { lat: 11.75, lng: 75.48 },
    { lat: 11.60, lng: 75.58 },
    { lat: 11.25, lng: 75.76 },
    { lat: 10.77, lng: 75.90 },
    { lat: 10.60, lng: 76.01 },
    { lat: 10.22, lng: 76.15 },
    { lat: 9.93, lng: 76.24 },
    { lat: 9.48, lng: 76.32 },
    { lat: 9.15, lng: 76.45 },
    { lat: 8.88, lng: 76.55 },
    { lat: 8.75, lng: 76.70 },
    { lat: 8.50, lng: 76.90 },
    { lat: 8.35, lng: 77.05 },
    { lat: 8.24, lng: 77.20 }, // Kaliyakkavilai south border coast
    
    // East Border (Western Ghats) from South to North
    { lat: 8.52, lng: 77.22 },
    { lat: 8.98, lng: 77.12 },
    { lat: 9.38, lng: 77.12 },
    { lat: 9.58, lng: 77.16 },
    { lat: 10.15, lng: 77.20 },
    { lat: 10.45, lng: 76.78 },
    { lat: 10.82, lng: 76.85 },
    { lat: 11.15, lng: 76.60 },
    { lat: 11.60, lng: 76.32 },
    { lat: 11.95, lng: 75.98 },
    { lat: 12.22, lng: 75.58 },
    { lat: 12.50, lng: 75.38 },
    { lat: 12.74, lng: 74.93 }
  ];

  // Polygon for Arabian Sea (Left part of canvas)
  const seaPolygonPoints = [
    { lat: 12.7958, lng: 74.8523 }, // Top-left corner
    { lat: 12.72, lng: 74.87 },
    { lat: 12.50, lng: 74.96 },
    { lat: 12.30, lng: 75.08 },
    { lat: 12.10, lng: 75.18 },
    { lat: 11.88, lng: 75.34 },
    { lat: 11.75, lng: 75.48 },
    { lat: 11.60, lng: 75.58 },
    { lat: 11.25, lng: 75.76 },
    { lat: 10.77, lng: 75.90 },
    { lat: 10.60, lng: 76.01 },
    { lat: 10.22, lng: 76.15 },
    { lat: 9.93, lng: 76.24 },
    { lat: 9.48, lng: 76.32 },
    { lat: 9.15, lng: 76.45 },
    { lat: 8.88, lng: 76.55 },
    { lat: 8.75, lng: 76.70 },
    { lat: 8.50, lng: 76.90 },
    { lat: 8.35, lng: 77.05 },
    { lat: 8.24, lng: 77.20 },
    { lat: 8.0776, lng: 77.20 }, // South border coast
    { lat: 8.0776, lng: 74.8523 }  // Bottom-left corner
  ];

  // Western Ghats mountain nodes
  const mountainPoints = [
    { lat: 11.60, lng: 76.32 },
    { lat: 11.15, lng: 76.60 },
    { lat: 10.45, lng: 76.78 },
    { lat: 10.15, lng: 77.20 },
    { lat: 9.58, lng: 77.16 },
    { lat: 8.98, lng: 77.12 },
    { lat: 8.52, lng: 77.22 }
  ];

  // NH-66 Coastal highway coordinates
  const nh66Route = [
    { lat: 12.5102, lng: 74.9852 },
    { lat: 11.8745, lng: 75.3704 },
    { lat: 11.2588, lng: 75.7804 },
    { lat: 9.9816, lng: 76.2998 },
    { lat: 9.4981, lng: 76.3388 },
    { lat: 8.8932, lng: 76.6141 },
    { lat: 8.4831, lng: 76.9515 }
  ];

  // MC Road Inland highway coordinates
  const mcRoadRoute = [
    { lat: 9.9816, lng: 76.2998 },
    { lat: 9.5916, lng: 76.5222 },
    { lat: 8.8932, lng: 76.6141 },
    { lat: 8.4831, lng: 76.9515 }
  ];

  // Major cities for labeling orientation
  const majorCities = [
    { name: "Trivandrum", lat: 8.4831, lng: 76.9515, xOffset: 8, yOffset: 3 },
    { name: "Kollam", lat: 8.8932, lng: 76.6141, xOffset: 8, yOffset: 3 },
    { name: "Kottayam", lat: 9.5916, lng: 76.5222, xOffset: 8, yOffset: 3 },
    { name: "Ernakulam", lat: 9.9816, lng: 76.2998, xOffset: -38, yOffset: -4 },
    { name: "Thrissur", lat: 10.5276, lng: 76.2144, xOffset: 8, yOffset: -2 },
    { name: "Palakkad", lat: 10.7867, lng: 76.6547, xOffset: -48, yOffset: 3 },
    { name: "Kozhikode", lat: 11.2588, lng: 75.7804, xOffset: 8, yOffset: 3 },
    { name: "Kannur", lat: 11.8745, lng: 75.3704, xOffset: 8, yOffset: 3 },
    { name: "Kasaragod", lat: 12.5102, lng: 74.9852, xOffset: 8, yOffset: 3 }
  ];

  // Colors based on dark mode toggle
  const eastLandColor = isDark ? "#0D0D0D" : "#F2F2F7"; // Landscape background
  const waterColor = isDark ? "#0A1628" : "#C9E8F0"; // Arabian Sea Water
  const keralaColor = isDark ? "#1C1C1E" : "#FFFFFF"; // Kerala State Highlighted (white in light, black in dark)
  const borderColor = isDark ? "#2C2C2E" : "#D1D1D6"; // State outline
  // routeColor is passed as parameter
  const highwayColor = isDark ? "#2C2C2E" : "#E5E5EA"; // NH-66/MC base lines
  const gridColor = isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.05)";
  const labelColor = isDark ? "rgba(255, 255, 255, 0.7)" : "#1C1C1E";
  const mountainColor = isDark ? "#2C2C2E" : "#E5E5EA";

  // Projected SVG coordinates
  const projectedKerala = detailedKeralaBorder.map(p => getSvgCoords(p.lat, p.lng, width, hPx));
  const projectedSea = seaPolygonPoints.map(p => getSvgCoords(p.lat, p.lng, width, hPx));
  const projectedRoute = routePoints.map(p => getSvgCoords(p.lat, p.lng, width, hPx));
  const projectedDepots = depots.map(d => ({ ...d, ...getSvgCoords(d.lat, d.lng, width, hPx) }));

  // Handle multiple active buses
  let projectedBuses = [];
  if (buses && buses.length > 0) {
    projectedBuses = buses.map(bus => ({
      ...bus,
      ...getSvgCoords(bus.lat, bus.lng, width, hPx)
    }));
  } else if (activeBus && activeBus.position) {
    projectedBuses = [{
      id: activeBus.id || activeBus.pnr || "active-bus",
      x: getSvgCoords(activeBus.position.lat, activeBus.position.lng, width, hPx).x,
      y: getSvgCoords(activeBus.position.lat, activeBus.position.lng, width, hPx).y,
      colorHex: activeBus.colorHex || "#C62828",
      busNo: activeBus.busNumber
    }];
  }

  // Generate paths
  const keralaPathD = projectedKerala.length > 0
    ? `M ${projectedKerala[0].x} ${projectedKerala[0].y} ` + projectedKerala.slice(1).map(p => `L ${p.x} ${p.y}`).join(" ") + " Z"
    : "";

  const seaPathD = projectedSea.length > 0
    ? `M ${projectedSea[0].x} ${projectedSea[0].y} ` + projectedSea.slice(1).map(p => `L ${p.x} ${p.y}`).join(" ") + " Z"
    : "";

  const nh66PathD = nh66Route.map(p => getSvgCoords(p.lat, p.lng, width, hPx));
  const nh66D = nh66PathD.length > 0 ? `M ${nh66PathD[0].x} ${nh66PathD[0].y} ` + nh66PathD.slice(1).map(p => `L ${p.x} ${p.y}`).join(" ") : "";

  const mcRoadPathD = mcRoadRoute.map(p => getSvgCoords(p.lat, p.lng, width, hPx));
  const mcRoadD = mcRoadPathD.length > 0 ? `M ${mcRoadPathD[0].x} ${mcRoadPathD[0].y} ` + mcRoadPathD.slice(1).map(p => `L ${p.x} ${p.y}`).join(" ") : "";

  // Latitudes and longitudes graticule lines
  const lats = [9, 10, 11, 12];
  const lngs = [75, 76, 77];

  return (
    <div style={{ position: "relative", width: "100%", height, backgroundColor: eastLandColor, borderRadius: "16px", overflow: "hidden", border: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.4)"}` }}>
      {toastVisible && (
        <div className="glass" style={{ position: "absolute", top: 8, left: 8, right: 8, zIndex: 10, padding: "6px 10px", borderRadius: "12px", display: "flex", alignItems: "center", gap: 8, border: `1px solid ${isDark ? "rgba(99, 102, 241, 0.3)" : "rgba(255,255,255,0.4)"}` }}>
          <AlertCircle size={14} color="var(--active-color)" />
          <span style={{ fontSize: "10px", color: "var(--ivory)" }}>Kerala Transit Atlas (Snapped Locally)</span>
          <button onClick={() => setToastVisible(false)} style={{ marginLeft: "auto", background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: "12px" }}>×</button>
        </div>
      )}

      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${hPx}`}>
        {/* Arabian Sea Water Polygon */}
        <path d={seaPathD} fill={waterColor} />

        {/* Detailed Kerala Land Shape with 3D drop shadow filter */}
        <path d={keralaPathD} fill={keralaColor} stroke={borderColor} strokeWidth="1.2" filter="drop-shadow(3px 5px 8px rgba(0,0,0,0.12))" />

        {/* graticule grid lines */}
        {lats.map(latVal => {
          const p1 = getSvgCoords(latVal, 74.8523, width, hPx);
          return (
            <g key={`lat-${latVal}`}>
              <line x1={0} y1={p1.y} x2={width} y2={p1.y} stroke={gridColor} strokeWidth="0.5" strokeDasharray="3 4" />
              <text x={3} y={p1.y - 2} fill={labelColor} fontSize="7" fontFamily="monospace" opacity="0.4">{latVal}°N</text>
            </g>
          );
        })}

        {lngs.map(lngVal => {
          const p1 = getSvgCoords(8.0776, lngVal, width, hPx);
          return (
            <g key={`lng-${lngVal}`}>
              <line x1={p1.x} y1={0} x2={p1.x} y2={hPx} stroke={gridColor} strokeWidth="0.5" strokeDasharray="3 4" />
              <text x={p1.x + 2} y={hPx - 4} fill={labelColor} fontSize="7" fontFamily="monospace" opacity="0.4">{lngVal}°E</text>
            </g>
          );
        })}

        {/* Neighboring States Labels */}
        <text x="260" y="45" fill={labelColor} fontSize="8" fontFamily="monospace" fontWeight="bold" letterSpacing="0.15em" opacity="0.3" transform="rotate(5, 260, 45)">KARNATAKA</text>
        <text x="275" y="190" fill={labelColor} fontSize="8" fontFamily="monospace" fontWeight="bold" letterSpacing="0.15em" opacity="0.3" transform="rotate(-15, 275, 190)">TAMIL NADU</text>
        
        {/* Ocean Label */}
        <text x="25" y="150" fill={isDark ? "rgba(255,255,255,0.12)" : "rgba(99, 102, 241, 0.25)"} fontSize="9" fontFamily="var(--font-heading)" fontStyle="italic" fontWeight="bold" letterSpacing="0.2em">ARABIAN SEA</text>

        {/* Western Ghats peaks */}
        {mountainPoints.map((pt, idx) => {
          const mCoords = getSvgCoords(pt.lat, pt.lng, width, hPx);
          return (
            <g key={`mountain-${idx}`}>
              <polygon
                points={`${mCoords.x},${mCoords.y - 5} ${mCoords.x - 5},${mCoords.y + 2} ${mCoords.x + 5},${mCoords.y + 2}`}
                fill={mountainColor}
                stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.1)"}
                strokeWidth="0.5"
              />
            </g>
          );
        })}
        <text x="238" y="115" fill={labelColor} fontSize="6" fontFamily="var(--font-heading)" letterSpacing="0.1em" opacity="0.4" transform="rotate(75, 238, 115)">WESTERN GHATS</text>

        {/* NH-66 Corridor */}
        {nh66D && (
          <>
            <path d={nh66D} fill="none" stroke={highwayColor} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={nh66D} fill="none" stroke="#C62828" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {/* MC Road Corridor */}
        {mcRoadD && (
          <>
            <path d={mcRoadD} fill="none" stroke={highwayColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={mcRoadD} fill="none" stroke="#C62828" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {/* City Landmarks Text Labels */}
        {majorCities.map((city, idx) => {
          const coords = getSvgCoords(city.lat, city.lng, width, hPx);
          return (
            <g key={`city-${idx}`}>
              <circle cx={coords.x} cy={coords.y} r="2.5" fill="#C62828" opacity="0.8" />
              {/* Text Halo for background contrast */}
              <text
                x={coords.x + city.xOffset}
                y={coords.y + city.yOffset}
                fill={isDark ? "#1C1C1E" : "#ffffff"}
                stroke={isDark ? "#1C1C1E" : "#ffffff"}
                strokeWidth="3.5"
                strokeLinejoin="round"
                fontSize="7.5"
                fontFamily="var(--font-mono)"
                fontWeight="700"
              >
                {city.name}
              </text>
              {/* Text Foreground */}
              <text
                x={coords.x + city.xOffset}
                y={coords.y + city.yOffset}
                fill={isDark ? "rgba(255,255,255,0.9)" : "#1C1C1E"}
                fontSize="7.5"
                fontFamily="var(--font-mono)"
                fontWeight="600"
              >
                {city.name}
              </text>
            </g>
          );
        })}

        {/* Dynamic Route Polyline */}
        {projectedRoute.length > 1 && (
          <path
            d={`M ${projectedRoute[0].x} ${projectedRoute[0].y} ` + projectedRoute.slice(1).map(p => `L ${p.x} ${p.y}`).join(" ")}
            fill="none"
            stroke={routeColor}
            strokeWidth="4"
            strokeOpacity="0.85"
            strokeDasharray="4 3"
          />
        )}

        {/* Dynamic Food Stop Lockout Circles */}
        {activeBus && activeBus.foodStops && activeBus.foodStops.map((stop, idx) => {
          const stopCoords = getSvgCoords(stop.lat, stop.lng, width, hPx);
          return (
            <g key={`lockout-${idx}`}>
              <circle cx={stopCoords.x} cy={stopCoords.y} r="18" fill="rgba(198, 40, 40, 0.03)" stroke="var(--ksrtc-red)" strokeWidth="1" strokeDasharray="2 2" />
            </g>
          );
        })}

        {/* Depots */}
        {projectedDepots.map((d, idx) => {
          const isOrigin = d.id === originId;
          const isDest = d.id === destinationId;
          const isSelected = isOrigin || isDest;
          const isHighlighted = highlightedDepotIds && highlightedDepotIds.includes(d.id);
          
          let ringColor = "none";
          let circleFill = "var(--ksrtc-red)";
          if (isOrigin) {
            ringColor = "#30D158";
            circleFill = "#30D158";
          } else if (isDest) {
            ringColor = "#FFD600";
            circleFill = "#FFD600";
          } else if (isHighlighted) {
            ringColor = "var(--info)";
            circleFill = "var(--info)";
          }
          
          // Determine if we should show label to prevent text overlaps
          const showLabel = 
            depots.length <= 15 || 
            isSelected || 
            isHighlighted || 
            (MAJOR_DEPOT_IDS.has(d.id) && depots.length <= 50);

          return (
            <g key={`depot-${d.id || idx}`} onClick={() => onClickDepot && onClickDepot(d)} style={{ cursor: "pointer" }}>
              {(isSelected || isHighlighted) && (
                <circle cx={d.x} cy={d.y} r="8" fill="none" stroke={ringColor} strokeWidth="1.5" className="pulse-selected-ring" />
              )}
              <circle cx={d.x} cy={d.y} r="4" fill={circleFill} stroke={keralaColor} strokeWidth="1" />
              <circle cx={d.x} cy={d.y} r="1.5" fill={isDark ? "#1C1C1E" : "#ffffff"} />
              
              {showLabel && (
                <>
                  <text
                    x={d.x + 6}
                    y={d.y + 3}
                    fill={isDark ? "#1C1C1E" : "#ffffff"}
                    stroke={isDark ? "#1C1C1E" : "#ffffff"}
                    strokeWidth="3.5"
                    strokeLinejoin="round"
                    fontSize="6.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="700"
                  >
                    {d.name.split(" ")[0]}
                  </text>
                  <text
                    x={d.x + 6}
                    y={d.y + 3}
                    fill={isHighlighted ? "var(--info)" : labelColor}
                    fontSize="6.5"
                    fontFamily="var(--font-mono)"
                    fontWeight={isSelected || isHighlighted ? "700" : "600"}
                  >
                    {d.name.split(" ")[0]}{lang !== "EN" && ` (${lang === "ML" ? (d.nameMl || d.name).split(" ")[0] : lang === "HI" ? (d.nameHi || d.name).split(" ")[0] : lang === "TA" ? (d.nameTa || d.name).split(" ")[0] : lang === "BN" ? (d.nameBn || d.name).split(" ")[0] : d.name.split(" ")[0]})`}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {/* Route Origin Circle */}
        {projectedRoute.length > 0 && (
          <g>
            <circle cx={projectedRoute[0].x} cy={projectedRoute[0].y} r="6" fill="#C62828" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx={projectedRoute[0].x} cy={projectedRoute[0].y} r="2" fill="#ffffff" />
          </g>
        )}

        {/* Route Destination Circle */}
        {projectedRoute.length > 0 && (
          <g>
            <polygon points={`${projectedRoute[projectedRoute.length-1].x},${projectedRoute[projectedRoute.length-1].y - 8} ${projectedRoute[projectedRoute.length-1].x + 5},${projectedRoute[projectedRoute.length-1].y} ${projectedRoute[projectedRoute.length-1].x - 5},${projectedRoute[projectedRoute.length-1].y}`} fill="var(--ksrtc-red)" />
            <circle cx={projectedRoute[projectedRoute.length-1].x} cy={projectedRoute[projectedRoute.length-1].y} r="3" fill="var(--ksrtc-red)" stroke="#ffffff" strokeWidth="1" />
          </g>
        )}

        {/* Animated Moving Bus Markers */}
        {projectedBuses.map((bus) => (
          <g key={bus.id} transform={`translate(${bus.x}, ${bus.y})`}>
            <circle cx="0" cy="0" r="10" fill={bus.colorHex || "var(--ksrtc-red)"} stroke="#FFFFFF" strokeWidth="2" className="pulse-red-dot" />
            {bus.busNo && (
              <text
                x="12"
                y="3"
                fill={labelColor}
                fontSize="7.5"
                fontWeight="bold"
                fontFamily="var(--font-mono)"
                stroke={isDark ? "#1C1C1E" : "#ffffff"}
                strokeWidth="2.5"
                paintOrder="stroke"
              >
                {bus.busNo.split("-").slice(-2).join("-")}
              </text>
            )}
          </g>
        ))}

        {/* Compass Rose */}
        <g transform={`translate(${width - 25}, 25)`} opacity="0.35">
          <circle cx="0" cy="0" r="12" fill="none" stroke={labelColor} strokeWidth="0.8" />
          <line x1="-15" y1="0" x2="15" y2="0" stroke={labelColor} strokeWidth="0.5" />
          <line x1="0" y1="-15" x2="0" y2="15" stroke={labelColor} strokeWidth="0.5" />
          <polygon points="0,-12 3,0 -3,0" fill="#ef4444" />
          <polygon points="0,12 3,0 -3,0" fill={labelColor} />
          <text x="-2" y="-14" fill={isDark ? "#fff" : "#000"} fontSize="7" fontWeight="bold" fontFamily="monospace">N</text>
        </g>

        {/* Scale Bar */}
        <g transform={`translate(${width - 55}, ${hPx - 12})`} opacity="0.45">
          <line x1="0" y1="0" x2="40" y2="0" stroke={labelColor} strokeWidth="1.2" />
          <line x1="0" y1="-3" x2="0" y2="3" stroke={labelColor} strokeWidth="1" />
          <line x1="40" y1="-3" x2="40" y2="3" stroke={labelColor} strokeWidth="1" />
          <text x="8" y="-4" fill={labelColor} fontSize="6.5" fontFamily="var(--font-mono)">50 km</text>
        </g>
      </svg>
    </div>
  );
}
// Helper component to render polylines on Google Maps
function GoogleMapsPolyline({ points, strokeColor = "#C62828", strokeOpacity = 0.8, strokeWeight = 4 }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !points || points.length === 0) return;

    const googlePolyline = new window.google.maps.Polyline({
      path: points,
      geodesic: true,
      strokeColor,
      strokeOpacity,
      strokeWeight,
    });

    googlePolyline.setMap(map);

    return () => {
      googlePolyline.setMap(null);
    };
  }, [map, points, strokeColor, strokeOpacity, strokeWeight]);

  return null;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

export default function KSRTCMap({
  height = "220px",
  center = DEFAULT_CENTER,
  zoom = 8,
  children,
  routePoints = [],
  depots = [],
  activeBus = null,
  onClickDepot,
  onMapInstance,
  options = {},
  routeColor = "#C62828",
  originId = null,
  destinationId = null,
  highlightedDepotIds = [],
  buses = []
}) {
  const [mapError, setMapError] = useState(!MAPS_API_KEY);
  const [activeTheme, setActiveTheme] = useState("light");

  useEffect(() => {
    // Listen for global google maps authentication errors
    window.gm_authFailure = () => {
      console.warn("Google Maps Auth failed, transitioning to SVG canvas map.");
      setMapError(true);
    };

    // Sync theme from localStorage on mount
    const syncTheme = () => {
      setActiveTheme(localStorage.getItem("ksrtc_theme") || "light");
    };
    syncTheme();

    // Use storage event instead of polling — fires when localStorage changes
    const handleStorage = (e) => {
      if (e.key === "ksrtc_theme") {
        setActiveTheme(e.newValue || "light");
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.gm_authFailure = null;
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const isDark = activeTheme === "dark";
  const currentStyles = isDark ? MAP_STYLES : LIGHT_MAP_STYLES;

  // If a Maps API key is present but the Google Maps script doesn't load
  // (auth failure, network block, or invalid key), fall back to the SVG map
  // after a short timeout to avoid leaving users with a blank area.
  useEffect(() => {
    if (!MAPS_API_KEY) return;
    let timeoutId = null;
    if (!window.google) {
      timeoutId = setTimeout(() => {
        console.warn("Google Maps did not load in time; using SVG fallback.");
        setMapError(true);
      }, 4000);
    }
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [MAPS_API_KEY]);

  if (mapError) {
    return (
      <SVGFallbackMap
        height={height}
        routePoints={routePoints}
        depots={depots}
        activeBus={activeBus}
        onClickDepot={onClickDepot}
        isDark={isDark}
        routeColor={routeColor}
        originId={originId}
        destinationId={destinationId}
        highlightedDepotIds={highlightedDepotIds}
        buses={buses}
      />
    );
  }

  return (
    <div style={{ height, width: "100%", borderRadius: "16px", overflow: "hidden", border: `1px solid ${isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.4)"}` }}>
      <APIProvider apiKey={MAPS_API_KEY} libraries={["places", "geometry", "routes"]}>
        <Map
          defaultCenter={center}
          defaultZoom={zoom}
          gestureHandling="cooperative"
          disableDefaultUI={true}
          styles={currentStyles}
          options={{
            styles: currentStyles,
            disableDefaultUI: true
          }}
          onTilesLoaded={(e) => {
            if (onMapInstance && e.map) {
              onMapInstance(e.map);
            }
          }}
          {...options}
        >
          {/* Render Route Polyline */}
          {routePoints && routePoints.length > 1 && (
            <GoogleMapsPolyline points={routePoints} strokeColor={routeColor} />
          )}

          {/* Render Depot Markers */}
          {depots && depots.map((d, idx) => (
            <Marker
              key={d.id || idx}
              position={{ lat: d.lat, lng: d.lng }}
              title={d.name}
              onClick={() => onClickDepot && onClickDepot(d)}
            />
          ))}

          {/* Render Active Bus Marker */}
          {activeBus && activeBus.position && (
            <Marker
              position={{ lat: activeBus.position.lat, lng: activeBus.position.lng }}
              title={activeBus.fleet ? activeBus.fleet.name : "KSRTC Live Bus"}
            />
          )}

          {/* Render Multiple simulated buses */}
          {buses && buses.map((bus) => (
            <Marker
              key={bus.id}
              position={{ lat: bus.lat, lng: bus.lng }}
              title={bus.busNo || "KSRTC Bus"}
            />
          ))}

          {children}
        </Map>
      </APIProvider>
    </div>
  );
}
