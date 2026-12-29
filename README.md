# MTAAFIX – Smart Community Infrastructure & Public Service Reporting System
### Production-Minded Backend API

[![Node.js](https://img.shields.io/badge/Node.js-v24.x-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.21.x-blue.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Community%20Server%209.0-forestgreen.svg)](https://www.mongodb.com/try/download/community)
[![License](https://img.shields.io/badge/License-ISC-brightgreen.svg)](#)

MTAAFIX is a smart, geospatial public-service reporting platform engineered for Tanzanian communities. It empowers citizens to report emergencies, municipal breakdowns, utility failures, and public hazards (fire, violence, water pipe bursts, uncollected waste, medical emergencies, road accidents). The system dynamically detects the responsible public department, searches for the closest physical service center using MongoDB 2dsphere geospatial indexing, and calculates both direct straight-line distance and OSRM road driving distance.

---

## 1. System Architecture & Features

- **Modular MVC-Inspired Design**: Clear separation between routes, controllers, services, models, validators, and middleware.
- **RESTful API v1**: All endpoints organized under `/api/v1/` with centralized JSON responses.
- **Local MongoDB Community Server & Compass**: Fully configured for local database `mongodb://127.0.0.1:27017/mtaafix`.
- **JWT & Role-Based Access Control (RBAC)**: Distinct permissions for `USER` (citizens) and `ADMIN` (officials).
- **Automated Reverse Geocoding**: OpenStreetMap Nominatim integration with caching, timeouts, and graceful offline fallback.
- **Dynamic Incident Classification**: Configurable database-driven department assignment tailored by region (e.g., DAWASA for Dar es Salaam vs. DUWASA for Dodoma).
- **Geospatial Distance & Road Routing**: Combines offline Haversine calculations with Open Source Routing Machine (OSRM) road distances and driving durations.
- **Optimized Media Uploads**: Multer file handling with Sharp image optimization (strips EXIF metadata, converts to WebP) and video metadata storage.
- **Real-Time WebSockets**: Socket.IO integration broadcasting instant alerts for new reports, status updates, and dispatch replies.
- **Interactive Swagger OpenAPI**: Live documentation interface hosted at `/api-docs`.

---

## 2. Technology Stack

- **Runtime & Framework**: Node.js (ES Modules), Express.js
- **Database**: MongoDB Community Server, Mongoose ODM, MongoDB Compass
- **Security**: Helmet, CORS, Express Rate Limit, bcryptjs, JWT
- **Validation**: Zod request schema validation
- **File Upload & Image Processing**: Multer, Sharp
- **Geospatial & Routing**: GeoJSON (Point, Polygon, 2dsphere), Turf.js geospatial polygon containment, Google Geocoding API & Google Places API (New), OpenStreetMap Nominatim, OSRM
- **Location Intelligence**: Multi-sample GPS continuous acquisition (`watchPosition`), dynamic quality thresholds (HIGH <=20m, ACCEPTABLE 21-50m, LOW 51-100m, INACCURATE >100m), verified landmark boundaries (NIT, Loyola High School, UDSM, Mlimani City, Muhimbili)
- **Real-Time Layer**: Socket.IO
- **Documentation**: Swagger UI Express, swagger-jsdoc

---

## 3. Project Directory Structure

```
mtaafix/
├── src/
│   ├── config/
│   │   ├── database.js               # MongoDB Mongoose connection & lifecycle
│   │   ├── environment.js            # Environment validation & configuration
│   │   └── socket.js                 # Socket.IO initialization & authenticated rooms
│   ├── models/
│   │   ├── User.js                   # Citizens and administrator accounts
│   │   ├── Department.js             # Public departments (Police, Fire, DAWASA, etc.)
│   │   ├── ServiceCenter.js          # Physical stations with 2dsphere GeoJSON points
│   │   ├── Landmark.js               # Verified landmarks with 2dsphere GeoJSON polygons
│   │   ├── Incident.js               # Reports with tracking numbers & locations
│   │   ├── Response.js               # Administrator replies and status updates
│   │   ├── Notification.js           # Real-time user & admin notifications
│   │   └── AuditLog.js               # Administrative action audit trail
│   ├── controllers/
│   │   ├── authController.js         # Register, login, admin login, getMe
│   │   ├── incidentController.js     # Create, list, track, status, assign
│   │   ├── departmentController.js   # CRUD operations for departments
│   │   ├── serviceCenterController.js# Geospatial lookup, verification, CRUD
│   │   ├── responseController.js     # Official response handling
│   │   ├── notificationController.js # Notification retrieval & read status
│   │   ├── geoController.js          # Reverse geocode & proximity queries
│   │   └── adminDashboardController.js# Overview stats, regional breakdown, audit
│   ├── routes/
│   │   ├── index.js                  # Mounts all sub-routers under /api/v1
│   │   ├── authRoutes.js
│   │   ├── incidentRoutes.js
│   │   ├── departmentRoutes.js
│   │   ├── serviceCenterRoutes.js
│   │   ├── responseRoutes.js
│   │   ├── notificationRoutes.js
│   │   ├── geoRoutes.js
│   │   └── adminDashboardRoutes.js
│   ├── services/
│   │   ├── GeolocationService.js     # Nominatim reverse geocoder & caching
│   │   ├── GoogleGeocodingService.js # Google Geocoding API integration (Tanzania context)
│   │   ├── GooglePlacesService.js    # Google Places API (New) nearby search
│   │   ├── LandmarkRecognitionService.js # Turf.js point-in-polygon & landmark queries
│   │   ├── LocationResolutionService.js # Unified Location Intelligence orchestrator
│   │   ├── RoutingService.js         # OSRM road distance & duration with fallback
│   │   ├── IncidentClassificationService.js # Category & regional department mapping
│   │   ├── NearbyServiceCenterService.js    # MongoDB $near / $geoNear queries
│   │   ├── NotificationService.js    # Persistent notifications & Socket.IO emits
│   │   └── MediaService.js           # Sharp image optimization & video sanitation
│   ├── middleware/
│   │   ├── authMiddleware.js         # JWT verification & requireAdmin guard
│   │   ├── validationMiddleware.js   # Zod request validation
│   │   ├── uploadMiddleware.js       # Multer multipart upload filter
│   │   ├── rateLimiterMiddleware.js  # Brute-force & API DDoS protection
│   │   ├── auditLoggerMiddleware.js  # Audit log recording
│   │   └── errorMiddleware.js        # Centralized error & 404 handlers
│   ├── validators/                   # Zod schemas for all endpoints
│   ├── utils/
│   │   ├── apiResponse.js            # Standardized API response structure
│   │   ├── logger.js                 # Structured console logger
│   │   ├── trackingNumberGenerator.js# Unique format MTF-YYYY-XXXXXX
│   │   └── distanceCalculator.js     # Great-circle Haversine formula
│   ├── seeders/
│   │   ├── adminSeeder.js            # Idempotent administrator account seeder
│   │   ├── departmentSeeder.js       # Default Tanzanian public departments
│   │   ├── serviceCenterSeeder.js    # Demonstration service centers
│   │   ├── landmarkSeeder.js         # Verified landmarks (Loyola, NIT, UDSM, Mlimani, Muhimbili)
│   │   └── index.js                  # Unified seeder runner
│   ├── docs/
│   │   └── swagger.js                # OpenAPI 3.0 specification
│   └── app.js                        # Express application factory
├── uploads/
│   ├── images/                       # Optimized WebP image storage
│   └── videos/                       # Sanitized short video storage
├── tests/
│   ├── mtaafix.test.js               # Comprehensive 16-point integration suite
│   └── test_upload.js                # Multipart form upload verification
├── .env.example
├── .env
├── .gitignore
├── package.json
├── server.js                         # Application entrypoint & HTTP server
├── API_DOCUMENTATION.md              # Complete REST endpoint reference
└── README.md
```

---

## 4. Getting Started

### Prerequisites

- **Node.js**: v18+ (tested on Node v24.15 LTS)
- **MongoDB Community Server**: Running locally on port `27017`
- **MongoDB Compass**: For database visualization

### Installation

1. Clone or navigate to the repository directory:
   ```bash
   cd c:\Users\MK\mtaafix
   ```

2. Copy environment file and configure variables:
   ```bash
   cp .env.example .env
   ```

3. Install project dependencies:
   ```bash
   npm install
   ```

4. Populate initial database records (Admin, Departments, Service Centers):
   ```bash
   npm run seed
   ```

5. Start the backend development server:
   ```bash
   npm run dev
   # or
   npm start
   ```

The server will launch at **`http://localhost:5000`**.

---

## 5. MongoDB Compass Configuration Guide

The application connects to your local MongoDB Community Server instance without requiring external cloud accounts or Atlas.

### Step 1: Connect in MongoDB Compass
1. Open **MongoDB Compass**.
2. In the **New Connection** screen, enter the connection string:
   ```text
   mongodb://127.0.0.1:27017/mtaafix
   ```
3. Click **Connect**.

### Step 2: View Collections
Under the **`mtaafix`** database in the left sidebar, you will see the 8 core collections:

1. **`users`**: Contains registered citizens and the seeded administrator (`admin@mtaafix.go.tz`).
2. **`departments`**: Contains public service authorities (`POLICE`, `FIRE_RESCUE`, `HEALTH`, `WATER_DAWASA`, `WATER_DUWASA`, `MUNICIPAL`).
3. **`servicecenters`**: Contains service centers across Dar es Salaam and Tanzania with GeoJSON points.
4. **`landmarks`**: Contains verified institutions (e.g., Loyola High School, NIT) with 2dsphere GeoJSON boundary polygons and center points.
5. **`incidents`**: Contains submitted incident reports with human-readable tracking numbers (e.g., `MTF-2026-000001`).
6. **`responses`**: Contains official administrator responses and dispatch updates linked to incidents.
7. **`notifications`**: Contains real-time alerts dispatched to citizens and admins.
8. **`auditlogs`**: Contains immutable records of all administrative actions.

### Step 3: Inspect Indexes
Select any collection and click the **Indexes** tab:
- **`landmarks`**: Verify the **`boundary_2dsphere`** and **`center_2dsphere`** indexes.
- **`servicecenters`**: Verify the **`location_2dsphere`** index on `{ location: "2dsphere" }`.
- **`incidents`**: Verify the unique index on **`trackingNumber_1`** and **`incidentLocation_2dsphere`**.
- **`users`**: Verify unique indexes on **`username_1`** and **`email_1`**.

---

## 6. Location Intelligence & Google Maps Platform Setup

MTAAFIX features a hybrid location intelligence pipeline:
- **Device GPS Acquisition**: Uses `navigator.geolocation.watchPosition` with `enableHighAccuracy: true`, multi-reading filtering, and accuracy grading (`HIGH` <= 20m, `ACCEPTABLE` 21-50m, `LOW` 51-100m, `INACCURATE` > 100m).
- **Turf.js Deterministic Polygon Containment**: Evaluates whether a coordinate is strictly `INSIDE` or `NEAR` registered institutional boundaries (NIT, Loyola, UDSM, etc.).
- **Google Maps Integration**:
  - Configure `GOOGLE_MAPS_SERVER_API_KEY` in `.env` for Google Geocoding API & Google Places API (New).
  - Configure `VITE_GOOGLE_MAPS_API_KEY` in `mtaafix-frontend/.env` for frontend Google Maps features.
  - If Google API keys are not supplied, MTAAFIX automatically fails over to the verified MongoDB landmark engine and OSM Nominatim reverse geocoding with strict Tanzanian regional normalization.

### Mobile Device Location Testing (Android Chrome)
- **HTTPS Context**: Browser Geolocation API requires a secure origin (`https://` or `http://localhost`). When testing from an Android phone over a LAN IP (e.g. `http://192.168.x.x`), Chrome disables `navigator.geolocation`.
  - **Recommended for Mobile Testing**: Use Chrome Remote Debugging with Port Forwarding (`chrome://inspect`) to forward `localhost:5173` over USB, or run a secure tunnel (e.g. Cloudflare Tunnel, ngrok, or local HTTPS).
- **Android Settings**:
  1. Ensure "Use location" is ON in Android Settings.
  2. In Chrome site permissions, grant "Allow" and toggle "Precise Location" to ON.
  3. Enable Wi-Fi & Bluetooth scanning in Location Services for rapid indoor/outdoor triangulation.

### Admin Location Diagnostics Tool
Administrators can access the live diagnostic suite at:
**`http://localhost:5173/admin/location-diagnostics`**
- Test preset calibration sites (Loyola High School, NIT, Sinza Mori, Muhimbili, Morogoro).
- View live browser GPS telemetry, accuracy radius, and reading age.
- Inspect real-time candidate evaluations, distance metrics, and polygon containment status.

---

## 6. Testing

Run the automated integration test suite:

```bash
npm test
```

The test suite validates:
1. Database connectivity and health status
2. Administrator seeder & dedicated authentication
3. Citizen user registration
4. Multi-identifier citizen login (email or username)
5. JWT token authentication on protected endpoints
6. Role-Based Access Control (RBAC) security enforcement
7. Incident submission & unique tracking code generation
8. Automatic department classification
9. Geospatial proximity queries (`$near`)
10. Administrative department reassignment
11. Zod input validation & coordinate range enforcement
12. Incident lifecycle updates (`PENDING` -> `IN_PROGRESS` -> `RESOLVED`)
13. Citizen report ownership isolation
14. Response creation & thread retrieval
15. Notification persistence & Socket.IO event generation
16. Centralized API error handling (404, duplicate keys, CastErrors)

---

## 7. Interactive API Documentation

Interactive Swagger documentation is served directly by the backend:

- **Swagger UI**: [http://localhost:5000/api-docs](http://localhost:5000/api-docs)
- **OpenAPI JSON**: [http://localhost:5000/api-docs.json](http://localhost:5000/api-docs.json)

You can test every endpoint directly inside Swagger UI by authenticating via the **Authorize** button with your JWT token.

---

## 8. Academic & Demonstration Notice

**IMPORTANT:** MTAAFIX is an independent academic research and engineering demonstration platform. It does not integrate directly with official Tanzania Police Force, Fire and Rescue Services, DAWASA, or municipal government live computer-aided dispatch (CAD) systems. Submitting a report into this system demonstrates architectural and algorithmic feasibility, and does not constitute an official emergency report to real-world emergency services.

---

## 9. Location Intelligence & Machine Learning Engine (Diagnostic Report & Architecture)

### Root Causes Diagnosed & Fixed

1. **Inaccurate Hardcoded Landmark Coordinates (`src/seeders/landmarkSeeder.js`, `LocationPickerMap.jsx`)**:
   - **NIT** was previously hardcoded at `[-6.7950, 39.2220]`; real OpenStreetMap (`way/363910319`, Mabibo Road, Mabibo Relini) places NIT at `[-6.8029725, 39.2218501]`.
   - **Loyola High School** was previously hardcoded at `[-6.7915, 39.2265]`; real OpenStreetMap (`way/363008694`, Kigogo Road, Mabibo Farasi) places Loyola at `[-6.8148511, 39.2317281]`.
   - **Mabibo Ward** (`relation/5477216`, `[-6.8083520, 39.2273417]`) was missing from MongoDB `landmarks`.
2. **Tanzania Administrative Zone vs. Region Confusion (Morogoro vs. Dar es Salaam)**:
   - OpenStreetMap returns `state: "Coastal Zone"` for Dar es Salaam, Pwani, Morogoro, and Tanga. `src/utils/tanzaniaAdmin.js` explicitly rejects multi-region zone names as regions and derives regions strictly from ISO 3166-2 codes, exact region names, or city/verified boundary matches.
3. **Device GPS vs. Searched Place Conflation**:
   - `GeolocationContext.jsx` previously initialized device coordinates to `DEFAULT_MAP_CENTER` and allowed manual pins to overwrite device GPS with fake `accuracy: 1`.
   - Now `deviceLocation`, `selectedTargetLocation`, and `incidentLocation` are strictly separated across `GeolocationContext.jsx`, `LocationPickerMap.jsx`, `IncidentWizard.jsx`, and `Incident.js`.
4. **Nominatim Autocomplete Policy & Async Races**:
   - Frontend direct Nominatim keystroke calls were replaced with `GET /api/v1/geo/search` backed by **Photon Geocoder** (`https://photon.komoot.io/api/`), debouncing (320ms), `AbortController` cancellation, TTL caching, and rate limiting.
   - Monotonic sequence tracking (`resolveSeqRef`) prevents delayed async responses from overwriting newer device GPS readings.

### Coordinate Standards (`src/utils/coordinates.js` & `mtaafix-frontend/src/utils/coordinates.js`)

- **Browser Geolocation**: `{ latitude, longitude }`
- **GeoJSON & MongoDB**: `{ type: "Point", coordinates: [longitude, latitude] }`
- **Leaflet**: `[latitude, longitude]`

### Accuracy Classes (Reported Estimate, Not a Guarantee)

- `0–20m`: `HIGH`
- `21–50m`: `GOOD`
- `51–100m`: `LIMITED`
- `>100m`: `LOW`

### API Endpoints Added under `/api/v1/geo`

- `GET /api/v1/geo/search?q=&lat=&lon=&limit=` — Hybrid Photon + MongoDB + Python ML search & ranking
- `POST /api/v1/geo/current-location` — Strict fresh device GPS validation + boundary containment (`INSIDE` vs `NEAR`)
- `POST /api/v1/geo/search-feedback` — Stores user selections & admin corrections in `locationSearchFeedback`
- `GET /api/v1/geo/nearby-landmarks?latitude=&longitude=&radiusMeters=` — MongoDB `2dsphere` `$nearSphere` lookup
- `GET /api/v1/geo/diagnostics` — Admin-only system health (Python ML, MongoDB `2dsphere`, Photon/Nominatim)
- `POST /api/v1/geo/train-ranker` — Admin-only offline evaluation & Logistic Regression training trigger
- `POST /api/v1/geo/landmarks` — Admin-only verified landmark creation/verification

### Python Geospatial & ML Service (`127.0.0.1:8001`)

- `GET /health`
- `POST /rank-place-candidates` (TF-IDF character n-grams 2..4 + cosine similarity + RapidFuzz + Swahili/English normalization + admin context + proximity + verification status)
- `POST /validate-landmark-boundary` (Polygon & MultiPolygon validation)
- `POST /calculate-location-matches` (Point-in-polygon + UTM Zone 37S metric distance)
- `POST /train-place-ranker` (Held-out evaluation tracking `Precision@1`, `Recall@3`, `topCandidateAccuracy`, `falseMatchRate`; deploys artifact only if it beats baseline)

---

## 10. Complete Dependency List

- **Node.js Backend (`package.json`)**: `express`, `mongoose`, `dotenv`, `cors`, `helmet`, `compression`, `morgan`, `bcryptjs`, `jsonwebtoken`, `zod`, `multer`, `sharp`, `socket.io`, `express-rate-limit`, `swagger-jsdoc`, `swagger-ui-express`, `@turf/boolean-point-in-polygon`, `@turf/helpers`, `supertest` (dev)
- **React Frontend (`mtaafix-frontend/package.json`)**: `react`, `react-dom`, `react-router-dom`, `axios`, `leaflet`, `react-leaflet`, `@turf/boolean-point-in-polygon`, `@turf/helpers`, `lucide-react`, `react-hot-toast`, `react-hook-form`, `@tanstack/react-query`, `recharts`, `date-fns`, `socket.io-client`, `zod`, `vite` (dev)
- **Python Geospatial & ML (`geospatial/requirements.txt`)**: `fastapi`, `uvicorn`, `scikit-learn`, `rapidfuzz`, `geopandas`, `shapely`, `pyproj`, `pandas`, `numpy`, `joblib`, `pymongo`, `pydantic`, `httpx`, `pytest` (with built-in pure-Python fallbacks in `geospatial/` when offline/constrained networks prevent wheel installation)

---

## 11. Terminal Commands to Start & Test All Services

```powershell
# 1. Seed MongoDB (Admin, Departments, Service Centers, Verified Tanzania Landmarks)
node src/seeders/index.js

# 2. Terminal 1 — Start Internal Python Geospatial & ML Service (127.0.0.1:8001)
geospatial\.venv\Scripts\python.exe geospatial\server.py

# 3. Terminal 2 — Start Node.js Express Backend API (http://localhost:5000)
node server.js

# 4. Terminal 3 — Start React + Vite Frontend (http://localhost:5173)
cd mtaafix-frontend
node node_modules\vite\bin\vite.js --host --port 5173

# Automated Tests:
geospatial\.venv\Scripts\python.exe -m unittest discover -s geospatial\tests -v
node --test tests\geospatial.test.js
node --test tests\mtaafix.test.js
```

*(Note: If PowerShell execution policy blocks `npm.ps1`, run `npm.cmd ...` or invoke `node` directly as shown above.)*

---

## 12. Real Android Chrome Field-Testing Procedure

> Browser `navigator.geolocation.watchPosition` requires a **secure context** (`https://` or `http://localhost`) and explicit **Precise Location** permission. Never record or claim physical GPS results without actually visiting the site on a real device.

### Setup on Android Chrome
1. Connect Android phone via USB with **USB Debugging** enabled, or expose `localhost:5173` via HTTPS tunnel (`ngrok` / Cloudflare Tunnel).
2. Using USB port forwarding: open `chrome://inspect/#devices` on desktop Chrome, enable **Port forwarding** (`5173 -> localhost:5173` and `5000 -> localhost:5000`), and open `http://localhost:5173` on Android Chrome.
3. On Android: **Settings → Location → ON**, enable **Google Location Accuracy** / Wi-Fi & Bluetooth scanning.
4. In Chrome site permissions (`🔒` icon → **Permissions → Location**): select **Allow** and enable **Use precise location**.
5. Test outdoors with clear sky view, tap **"Tambua Eneo (GPS)"** (and separately test Place Search in the map bar), then inspect `/admin/location-diagnostics` (`admin@mtaafix.go.tz`).

### Field-Test Verification Log Template

| Test Site | Actual Physical Location | Device GPS `[Lat, Lon]` | Reported Accuracy (m) | Search Query Tested | Geocoder / ML Candidates | Final Map Coordinates | Boundary Verified? | Result Correct? |
|---|---|---|---|---|---|---|---|---|
| 1. Mabibo, Ubungo | | | | `Mabibo` / `Mabibo Ubungo` | | | | |
| 2. National Institute of Transport | | | | `NIT` / `National Institute of Transport` | | | | |
| 3. Loyola High School | | | | `Loyola High School` | | | | |
| 4. Other Dar es Salaam location | | | | *(your site)* | | | | |
| 5. Outside Dar es Salaam | | | | *(e.g. Morogoro / Dodoma)* | | | | |

