# KSRTC AI Connect - Bug Analysis & Fixes

## Issue 1: Search Results Blank on Vercel (CRITICAL)

### Problem
When user clicks "Search Buses" button on Vercel deployment, the search results area becomes blank/disappears instead of showing available buses.

### Root Cause Analysis
After reviewing `JourneyPlanner.jsx` (lines 1116-1300+), the search results are conditionally rendered with:
```jsx
{searched && (
  <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
    {/* Results rendering */}
  </div>
)}
```

**Problem:** The conditional is checking `searched` state, but when deployed to Vercel:
1. **API_BASE_URL misconfiguration** - The `VITE_API_BASE_URL` env var may not be set correctly for Vercel
2. **State reset on render** - The `searched` state gets reset when component re-mounts
3. **Missing error handling** - If API calls fail silently, `searched` remains false
4. **Layout collapse** - The flex container collapses when `buses` array is empty

### Solution 1: Fix API Base URL on Vercel
**File:** `.env.production` (needs to be created)
```
VITE_API_BASE_URL=https://ksrtc-ai-connect.vercel.app/api
```

**File:** `vercel.json` (verify configuration)
```json
{
  "buildCommand": "npm run vercel-build",
  "outputDirectory": "dist",
  "env": {
    "VITE_API_BASE_URL": "@api_base_url"
  }
}
```

### Solution 2: Add Debug Logging
**File:** `src/components/JourneyPlanner.jsx` (around line 288-350)
```javascript
const handleSearch = (e) => {
  e.preventDefault();
  console.log("🔍 Search triggered");
  console.log("Origin:", origin);
  console.log("Destination:", destination);
  
  if (!origin || !destination) {
    console.warn("⚠️ Origin or destination missing");
    return;
  }

  // ... existing code ...
  
  setBuses(availableBuses);
  setSearched(true);
  console.log("✅ Search completed, buses found:", availableBuses.length);
  setBookingStep("search");
};
```

### Solution 3: Fix Results Container Visibility
**File:** `src/components/JourneyPlanner.jsx` (line 1116-1118)
Change from:
```jsx
{searched && (
  <div style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
```

To:
```jsx
{searched && (
  <div style={{ 
    marginTop: "16px", 
    display: "flex", 
    flexDirection: "column", 
    gap: "12px",
    minHeight: "100px"  // Prevent collapse
  }}>
```

### Solution 4: Add Empty State Handler
Around line 1143-1152, improve the empty state logic:
```jsx
{buses.filter(bus => {
  if (!canBoardBus(bus)) return false;
  if (selectedBusType === "All") return true;
  if (selectedBusType === "SWIFT") return bus.fleet.swift;
  if (selectedBusType === "Sleeper") return bus.fleet.layout.toLowerCase().includes("sleeper") || bus.fleet.name.toLowerCase().includes("sleeper");
  if (selectedBusType === "Super Fast") return bus.fleet.name.toLowerCase().includes("super fast") || bus.fleet.id.includes("super_fast");
  if (selectedBusType === "Ordinary") return bus.fleet.id === "ordinary";
  return true;
}).length === 0 ? (
  <div style={{ 
    textAlign: "center", 
    color: "var(--text-muted)", 
    padding: "20px",
    borderRadius: "var(--radius-md)",
    backgroundColor: "var(--surface-2)"
  }}>
    <div style={{ fontSize: "14px", marginBottom: "8px" }}>No buses available</div>
    <div style={{ fontSize: "12px" }}>
      {t("no_boardable_buses")} - Try different search criteria
    </div>
  </div>
) : (
  // ... existing code ...
)}
```

---

## Issue 2: Lost & Found Notifications - Admin Missing Messages

### Problem
When a user registers a lost or found item, the notification should appear in:
1. The user's notification bar ✅ (WORKING)
2. Admin's dashboard ❌ (MISSING)
3. Messages section ❌ (MISSING)

Only local storage is being used - no backend persistence or admin notification system.

### Root Cause Analysis
**File:** `src/components/LostFound.jsx` (lines 20-88)

Current implementation:
```javascript
// Save to user-facing lost items list
const updated = [payload, ...items];
setItems(updated);
localStorage.setItem("ksrtc_lostItems", JSON.stringify(updated));

// Save to admin registry
const registry = JSON.parse(localStorage.getItem("ksrtc_registry_lost") || "[]");
registry.unshift(payload);
localStorage.setItem("ksrtc_registry_lost", JSON.stringify(registry));

// Push notification
const newNotif = { /* ... */ };
```

**Problem:** 
- Only uses `localStorage` (single browser, no cross-device sync)
- No backend API endpoint to persist to database
- No real-time messaging to admin
- Admin notifications not implemented

### Solution 1: Create Backend Endpoint for Lost & Found Reports
**File:** `backend/server.js` (add new route)
```javascript
// Lost & Found Report Submission
app.post("/api/lost-found-report", async (req, res) => {
  try {
    const { title, description, busNo, dateLost, contact, photoUrl, type } = req.body;
    
    if (!title || !busNo || !contact) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const payload = {
      id: (type === "Found" ? "FD" : "LF") + Math.floor(1000 + Math.random() * 9000),
      title,
      description,
      busNo,
      dateLost,
      contact,
      photoUrl,
      type,
      status: "Submitted",
      timestamp: new Date().toISOString(),
      ipAddress: req.ip || req.headers["x-forwarded-for"]
    };

    // TODO: Save to MongoDB
    // const db = await getMongoDb();
    // await db.collection("lost_found_reports").insertOne(payload);

    // Send to admin notification system (can integrate with email/SMS later)
    const adminNotif = {
      id: `admin_lf_${payload.id}`,
      type: "lost_found",
      title: `${type} Item: ${title}`,
      body: `Bus ${busNo}, Contact: ${contact}`,
      payload,
      timestamp: new Date().toISOString()
    };
    
    // Store admin notification
    // TODO: Send via WebSocket to connected admins
    // TODO: Send email to admin@ksrtc.in
    
    res.json({ success: true, id: payload.id, ...payload });
  } catch (error) {
    console.error("Lost/Found report error:", error);
    res.status(500).json({ error: "Failed to process report" });
  }
});
```

### Solution 2: Create Admin Notification Handler
**File:** `backend/lib/notificationService.js` (NEW FILE)
```javascript
// Admin notification service
export class NotificationService {
  static adminQueue = [];
  
  static async sendLostFoundAlert(report) {
    const notification = {
      id: `lf_${Date.now()}`,
      type: "lost_found",
      title: `🆕 ${report.type} Item Report`,
      body: `${report.title} - Bus ${report.busNo}. Contact: ${report.contact}`,
      reportId: report.id,
      timestamp: new Date().toISOString(),
      priority: "high"
    };
    
    this.adminQueue.push(notification);
    
    // TODO: Integrate with:
    // 1. WebSocket for real-time updates
    // 2. Email notifications to admin@ksrtc.in
    // 3. SMS alerts to admin team
    
    return notification;
  }
  
  static getAdminNotifications() {
    return this.adminQueue.slice(0, 50); // Last 50
  }
}
```

### Solution 3: Update Frontend to Call Backend
**File:** `src/components/LostFound.jsx` (lines 25-88)
```javascript
const handleSubmit = async (e) => {
  e.preventDefault();
  if (!formData.title || !formData.busNo) return;

  const payload = {
    ...formData,
    type: reportType,
    photoUrl: formData.photoUrl || "https://images.unsplash.com/photo-1544816155-12df9643f363?w=120&auto=format&fit=crop&q=60"
  };

  try {
    // Send to backend
    const response = await fetch("/api/lost-found-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error("Failed to submit report");
    }

    const result = await response.json();

    // Save locally for offline access
    const updated = [result, ...items];
    setItems(updated);
    localStorage.setItem("ksrtc_lostItems", JSON.stringify(updated));

    // Create user notification
    const newNotif = {
      id: `lf_${result.id}_${Date.now()}`,
      icon: reportType === "Found" ? "🟢" : "📦",
      title: reportType === "Found" ? `Item Found: ${result.title}` : `Lost Item Report: ${result.title}`,
      body: `${reportType} report on Bus ${result.busNo}. Claim ID: ${result.id}. Contact: ${result.contact}.`,
      time: "Just now",
      isLostFound: true
    };

    const existingNotifs = JSON.parse(localStorage.getItem("ksrtc_notifications") || "[]");
    existingNotifs.unshift(newNotif);
    localStorage.setItem("ksrtc_notifications", JSON.stringify(existingNotifs));

    window.dispatchEvent(new CustomEvent("ksrtc:new_notification", { detail: newNotif }));

    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setShowForm(false);
      setFormData({
        title: "", description: "", busNo: "", dateLost: "", contact: "", photoUrl: ""
      });
    }, 2800);
  } catch (error) {
    console.error("Report submission error:", error);
    alert("Failed to submit report. Please try again.");
  }
};
```

### Solution 4: Create Admin Message Dashboard
**File:** `src/components/AdminDashboard.jsx` (enhance existing)

Add Lost & Found Panel:
```jsx
const LostFoundAdmin = () => {
  const [lostFoundReports, setLostFoundReports] = useState([]);
  const [filter, setFilter] = useState("all"); // all, lost, found, resolved

  useEffect(() => {
    const reports = JSON.parse(localStorage.getItem("ksrtc_registry_lost") || "[]");
    setLostFoundReports(reports);
  }, []);

  const filtered = lostFoundReports.filter(r => {
    if (filter === "all") return true;
    if (filter === "lost") return r.type === "Lost";
    if (filter === "found") return r.type === "Found";
    if (filter === "resolved") return r.status === "Resolved";
    return true;
  });

  return (
    <div style={{ padding: "16px" }}>
      <h2>📦 Lost & Found Reports</h2>
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px" }}>
        {["all", "lost", "found", "resolved"].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: "6px 12px",
              background: filter === f ? "var(--ksrtc-red)" : "var(--surface-2)",
              color: filter === f ? "#fff" : "var(--text-primary)",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer"
            }}
          >
            {f.toUpperCase()} ({filtered.length})
          </button>
        ))}
      </div>

      {filtered.map(report => (
        <div
          key={report.id}
          style={{
            padding: "12px",
            borderRadius: "8px",
            border: "1px solid var(--border)",
            marginBottom: "8px",
            backgroundColor: report.type === "Found" ? "rgba(48,209,88,0.05)" : "rgba(198,40,40,0.05)"
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ fontWeight: "bold" }}>{report.title}</span>
            <span style={{
              fontSize: "12px",
              padding: "2px 8px",
              borderRadius: "4px",
              background: report.type === "Found" ? "#30D158" : "#C62828",
              color: "#fff"
            }}>
              {report.type}
            </span>
          </div>
          <div style={{ fontSize: "13px", color: "var(--text-secondary)", marginBottom: "4px" }}>
            <strong>Bus:</strong> {report.busNo} | <strong>Date:</strong> {report.dateLost}
          </div>
          <div style={{ fontSize: "13px", color: "var(--text-secondary)" }}>
            <strong>Contact:</strong> {report.contact} | <strong>Status:</strong> {report.status}
          </div>
        </div>
      ))}
    </div>
  );
};
```

---

## Testing Checklist

### Local Testing (http://localhost:5173)
- [ ] Open Journey Planner tab
- [ ] Enter origin and destination
- [ ] Click "Search Buses" button
- [ ] Verify search results appear (not blank)
- [ ] Check browser console for debug logs
- [ ] File a Lost & Found report
- [ ] Check Admin Dashboard for the report
- [ ] Verify notification appears in top bar

### Vercel Testing (https://your-deployment.vercel.app)
- [ ] Repeat all local tests
- [ ] Check Network tab for API calls to `/api/*`
- [ ] Verify `VITE_API_BASE_URL` is correct in Vercel environment
- [ ] Test on mobile (iPhone Safari, Android Chrome)
- [ ] File Lost & Found report - admin should receive it
- [ ] Check notification bar updates in real-time

### Backend Testing
```bash
# Test Lost & Found endpoint
curl -X POST http://localhost:4000/api/lost-found-report \
  -H "Content-Type: application/json" \
  -d '{
    "title": "iPhone 14 Pro",
    "description": "Silver, in black case",
    "busNo": "KL-15-A-1234",
    "dateLost": "2026-06-14",
    "contact": "+919876543210",
    "photoUrl": "https://example.com/photo.jpg",
    "type": "Lost"
  }'

# Should return:
# { "success": true, "id": "LF2547", ... }
```

---

## Priority

1. **CRITICAL**: Fix search results blank issue (affects core booking flow)
2. **HIGH**: Implement Lost & Found backend endpoint (affects admin operations)
3. **MEDIUM**: Add admin notification dashboard (nice-to-have)
4. **LOW**: Add WebSocket real-time updates (future enhancement)
