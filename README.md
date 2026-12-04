# Real-Time Public Transport Tracking System

A production-oriented MERN stack web application for local buses, private buses, and intercity public transport services. Drivers share real-time GPS locations along confirmed road routes, while passengers discover approaching buses at intermediate stops, view road-based arrival estimates, and track buses live on an interactive map.

---

## 1. Objectives & Scope

- **Two User Roles Only**: `DRIVER` and `PASSENGER` (no Admin panel, no school/college bus modules, no ticket booking or payment gateways).
- **Real Data Only**: No dummy buses, simulated GPS coordinates, hardcoded routes, or fake ETAs.
- **Geoapify + Leaflet**: Actual road routing, address autocomplete, forward/reverse geocoding, and interactive map rendering via a secure backend Geoapify proxy.
- **Direction-Aware Route Matching**: Passengers can board from intermediate towns/stops; buses travelling in the opposite direction or already past the pickup point are excluded.

---

## 2. Technology Stack

### Frontend
- **React 19** (`.jsx` components) + **Vite**
- **Tailwind CSS v4**
- **React Router DOM**
- **Leaflet** & **React Leaflet**
- **Socket.IO Client**
- **Axios** (with automatic JWT refresh-token rotation)
- **React Hook Form** + **Zod**
- **Lucide React**

### Backend
- **Node.js (LTS v22)** + **Express 5** (`.js` modules)
- **MongoDB** + **Mongoose**
- **Socket.IO** (JWT-authenticated rooms)
- **JWT** (`jsonwebtoken`) + **bcryptjs** + **cookie-parser**
- **Helmet**, **CORS**, **express-rate-limit**, **Zod**, **Pino**

### Testing
- **Vitest**, **Supertest**, **mongodb-memory-server**, **React Testing Library**

---

## 3. System Architecture

1. **Authentication & Sessions**: JWT access tokens (short-lived, returned in JSON) paired with `httpOnly` refresh tokens stored as SHA-256 hashes in MongoDB `Session` documents with rotation and reuse detection.
2. **Geoapify Proxy (`backend/services/geoapifyService.js`)**: Keeps `GEOAPIFY_API_KEY` on the server, caches autocomplete/geocoding/routing responses in a bounded TTL cache, enforces timeouts and retries, and proxies map tiles at `/api/v1/locations/tiles/:z/:x/:y.png`.
3. **Route Matching (`backend/services/routeMatchingService.js`)**: Projects bus, passenger pickup, and passenger destination onto ordered GeoJSON road segments (`LineString` / `MultiLineString`), validates `busProgress <= pickupProgress < destinationProgress`, handles route loops, and enforces `FIXED_STOPS`, `FLEXIBLE_PICKUP`, or `BOTH` policies.
4. **Road-Based ETA (`backend/services/etaService.js`)**: Computes remaining road distance along the confirmed route, blends baseline route speed with valid live GPS speed (safe against zero speed), adds stop dwell time, and suspends ETA when tracking is `DELAYED`, `UNAVAILABLE`, `STATIONARY`, or `DEVIATED`.
5. **GPS Freshness Monitor (`backend/jobs/trackingMonitor.js`)**: Transitions active trips from `LIVE` (≤30s) → `DELAYED` (30–120s) → `UNAVAILABLE` (>120s) and notifies subscribed passengers via Socket.IO.

---

## 4. Database Models (`backend/models/`)

- `User.js`: `fullName`, `mobileNumber` (unique per `role`), `passwordHash`, `role` (`DRIVER` | `PASSENGER`), `mobileVerified`, `verificationStatus`.
- `Session.js`: `userId`, `refreshTokenHash`, `expiresAt` (TTL index), `revokedAt`.
- `Bus.js`: `driverId`, `busName`, `registrationNumber` (unique uppercase index), `ownershipVerificationStatus`.
- `Route.js`: `driverId`, `startLocation`, `destination`, `waypoints`, `stops`, `geometry` (`2dsphere`), `routeSegments`, `cumulativeDistances`, `distanceMeters`, `estimatedDurationSeconds`, `pickupPolicy`, `approvedPickupPoints`, `approvedPickupZones`, `routeVersion`, `isConfirmed`.
- `Trip.js`: `driverId`, `busId`, `routeId`, `confirmedRouteSnapshot`, `status`, `trackingStatus`, `latestLocation` (`2dsphere`), `lastUpdatedAt`, `lastSequenceNumber`, `routeProgress`, `routeDeviationStatus`. Enforces one `ACTIVE` trip per driver and per bus via partial unique indexes.
- `PassengerTrackingHistory.js`: `passengerId`, `tripId`, `busId`, `pickupLocation`, `destination`, `status` (`TRACKING` | `STOPPED` | `BUS_TRIP_ENDED` | `TRACKING_UNAVAILABLE`). Partial unique index prevents duplicate active tracking records.
- `PickupRequest.js`: `passengerId`, `driverId`, `tripId`, `pickupLocation`, `status` (`PENDING` | `ACKNOWLEDGED` | `DECLINED` | `CANCELLED` | `EXPIRED`), `expiresAt`.
- `LocationHistory.js`: Short-term GPS breadcrumb trail with MongoDB TTL index (`GPS_HISTORY_RETENTION_DAYS`).

---

## 5. REST API Endpoints (`/api/v1`)

- **Health**: `GET /health`
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/change-password`, optional OTP endpoints (`OTP_ENABLED=true`)
- **Buses (Driver)**: `POST /buses`, `GET /buses/my-buses`, `GET /buses/:id`, `PATCH /buses/:id`, `DELETE /buses/:id`
- **Routes (Driver)**: `POST /routes/preview`, `POST /routes`, `GET /routes/my-routes`, `GET /routes/:id`, `PATCH /routes/:id`, `DELETE /routes/:id`
- **Trips**: `POST /trips/start`, `GET /trips/active`, `GET /trips/history`, `GET /trips/:id`, `POST /trips/:id/stop`, `POST /trips/:id/interrupt`, `POST /trips/:id/update-route`, `POST /trips/:id/location`
- **Passenger**: `POST /passenger/search`, `POST /passenger/tracking/start`, `GET /passenger/tracking/active`, `POST /passenger/tracking/:id/stop`, `GET /passenger/history`, `GET /passenger/history/:id`, `DELETE /passenger/history/:id`
- **Pickup Requests**: `POST /pickup-requests`, `GET /pickup-requests/my-requests`, `PATCH /pickup-requests/:id/respond`, `PATCH /pickup-requests/:id/cancel`
- **Locations (Geoapify Proxy)**: `GET /locations/autocomplete`, `GET /locations/geocode`, `GET /locations/reverse`, `GET /locations/places`, `POST /locations/route`, `POST /locations/walking-route`, `GET /locations/tiles/:z/:x/:y.png`

---

## 6. Socket.IO Events

- **Client → Server**: `trip:subscribe`, `trip:unsubscribe`, `trip:sync`, `driver:location:update`
- **Server → Client**: `trip:started`, `trip:location:updated`, `trip:route:updated`, `trip:ended`, `tracking:delayed`, `tracking:unavailable`, `tracking:restored`, `pickup:requested`, `pickup:responded`, `search:invalidate`

---

## 7. Local Development Setup

### Prerequisites
- Node.js 20+ LTS (tested with v22.14.0)
- MongoDB Atlas or local MongoDB instance
- Geoapify API key (free tier available at [geoapify.com](https://www.geoapify.com/))

### Backend
```bash
cd backend
cp .env.example .env
# Fill in MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, GEOAPIFY_API_KEY
npm install
npm run dev
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

---

## 8. Running Automated Tests & Production Build

```bash
# Backend integration & unit tests (uses mongodb-memory-server)
cd backend
npm test

# Frontend unit tests & Vite production build
cd frontend
npm test
npm run build
```

---

## 9. Deployment (Free-Tier Compatible)

- **Database**: MongoDB Atlas (M0 Free Cluster).
- **Backend (Render)**: Use `render.yaml` at the repo root (`rootDir: backend`, `npm install`, `npm start`, health check `/api/v1/health`). Set `NODE_ENV=production`, `TRUST_PROXY=1`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEOAPIFY_API_KEY`, `FRONTEND_URL`, and `CORS_ORIGINS`. Note: Render free tier spins down after inactivity (cold starts).
- **Frontend (Vercel)**: Deploy `frontend/` with `frontend/vercel.json` (handles SPA rewrites). Set `VITE_API_BASE_URL` and `VITE_SOCKET_URL` to your Render backend URL.

---

## 10. Known Limitations & Security Notes

- **Browser Background GPS**: Web browsers may throttle or pause `navigator.geolocation.watchPosition()` when minimized, locked, or in battery-saver mode. Drivers are informed on the Active Trip screen; a future native Android app with a foreground service would be needed for guaranteed background GPS.
- **Vehicle & Driver Verification**: Indian mobile number and registration format validation do not verify real-world vehicle ownership or driving authorization. `ownershipVerificationStatus` and `verificationStatus` are kept distinct and honest.
- **Optional OTP (`OTP_ENABLED=false`)**: Disabled by default so registration/login work without paid SMS credits. When enabled, a real SMS provider URL and API key must be configured.
- **Geoapify Free-Tier Quotas**: Protected via backend caching, autocomplete debouncing, and rate limiting, but heavy usage may still require upgrading your Geoapify plan.
