# MTAAFIX API Documentation

**API Version:** `v1`  
**Base URL:** `http://localhost:5000/api/v1`  
**Interactive Swagger UI:** `http://localhost:5000/api-docs`  
**Swagger JSON Specification:** `http://localhost:5000/api-docs.json`  
**Service Health Check:** `http://localhost:5000/health`  

---

## Table of Contents
1. [Authentication & Authorization](#1-authentication--authorization)
2. [Standard Response Formats](#2-standard-response-formats)
3. [GPS & Coordinates Format](#3-gps--coordinates-format)
4. [API Endpoints Reference](#4-api-endpoints-reference)
   - [Health Check](#health-check)
   - [Authentication](#authentication)
   - [Geolocation & Proximity](#geolocation--proximity)
   - [Incidents Management](#incidents-management)
   - [Departments](#departments)
   - [Service Centers](#service-centers)
   - [Incident Responses](#incident-responses)
   - [Notifications](#notifications)
   - [Admin Dashboard & Analytics](#admin-dashboard--analytics)
5. [Real-Time Socket.IO Events](#5-real-time-socketio-events)

---

## 1. Authentication & Authorization

Protected endpoints require a Bearer token in the `Authorization` header:

```http
Authorization: Bearer <your_jwt_token>
```

### Roles:
- `USER`: Registered citizen (can submit reports, view own reports, receive notifications).
- `ADMIN`: Platform administrator (can view all incidents across Tanzania, change incident statuses, assign departments, add/verify service centers, view analytics, and respond).

---

## 2. Standard Response Formats

### Success Response (`200 OK` / `201 Created`)
```json
{
  "success": true,
  "message": "Incident reported successfully",
  "data": { ... },
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 10,
    "totalPages": 5
  }
}
```

### Error Response (`400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `429 Too Many Requests`)
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "latitude",
      "message": "Latitude must be between -90 and 90"
    }
  ]
}
```

---

## 3. GPS & Coordinates Format

In accordance with the **GeoJSON** standard (RFC 7946) and MongoDB 2dsphere indexing requirements:

- **GeoJSON Point coordinates are always `[longitude, latitude]`**:
```json
"location": {
  "type": "Point",
  "coordinates": [39.2083, -6.7885]
}
```
- In REST query parameters or form submissions, pass decimal degrees:
  - `latitude`: between `-90.0` and `90.0`
  - `longitude`: between `-180.0` and `180.0`

---

## 4. API Endpoints Reference

### Health Check

#### `GET /health` or `GET /api/v1/health`
Checks backend and MongoDB Community Server connection status.

**Response:**
```json
{
  "success": true,
  "message": "MTAAFIX Backend Service Health",
  "data": {
    "status": "UP",
    "timestamp": "2026-11-19T16:38:15.704Z",
    "uptimeSeconds": 120,
    "database": {
      "status": "CONNECTED",
      "name": "mtaafix",
      "type": "MongoDB Community Server"
    },
    "services": {
      "reverseGeocoding": "ACTIVE",
      "routingOSRM": "ACTIVE",
      "socketIO": "ACTIVE"
    }
  }
}
```

---

### Authentication

#### `POST /api/v1/auth/register`
Register a citizen account (Role is strictly `USER`).

**Request Body:**
```json
{
  "fullName": "Baraka Mwangi",
  "username": "baraka_m",
  "email": "baraka@example.co.tz",
  "phoneNumber": "+255712345678",
  "password": "Password123!"
}
```

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "token": "eyJhbGciOi...",
    "user": {
      "_id": "6aff...",
      "fullName": "Baraka Mwangi",
      "username": "baraka_m",
      "email": "baraka@example.co.tz",
      "role": "USER",
      "isActive": true
    }
  }
}
```

#### `POST /api/v1/auth/login`
Universal citizen or admin login with email or username.

**Request Body:**
```json
{
  "identifier": "baraka@example.co.tz",
  "password": "Password123!"
}
```

#### `POST /api/v1/auth/admin/login`
Dedicated administrative authentication endpoint.

**Request Body:**
```json
{
  "email": "admin@mtaafix.go.tz",
  "password": "AdminSecure2026!#MtaaFix"
}
```

#### `GET /api/v1/auth/me`
Retrieve profile of currently authenticated user.  
**Headers:** `Authorization: Bearer <token>`

---

### Geolocation & Proximity

#### `POST /api/v1/geo/resolve` *(NEW — Location Intelligence & Landmark Engine)*
High-precision unified location resolution endpoint. Combines device GPS accuracy telemetry, Turf.js GeoJSON polygon boundary containment, Google Places (New) nearby search, and Google / Nominatim reverse geocoding into a definitive user location card.

**Request Body:**
```json
{
  "latitude": -6.7915,
  "longitude": 39.2265,
  "accuracyMeters": 14.5,
  "timestamp": 1732066800000
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Location resolved successfully",
  "data": {
    "coordinates": {
      "latitude": -6.7915,
      "longitude": 39.2265
    },
    "accuracyMeters": 14.5,
    "accuracyStatus": "HIGH",
    "displayTitle": "Loyola High School",
    "administrativeLocation": {
      "country": "Tanzania",
      "region": "Dar es Salaam",
      "district": "Ubungo",
      "ward": "Sinza",
      "formattedAddress": "26, Seminar Road, Sinza, Ubungo Municipal, Dar es Salaam, Coastal Zone, 14129, Tanzania"
    },
    "nearestLandmark": {
      "name": "Loyola High School",
      "officialName": "Loyola High School Dar es Salaam",
      "category": "SCHOOL",
      "distanceMeters": 0,
      "locationStatus": "INSIDE",
      "verifiedBoundary": true,
      "landmarkId": "6affc8c0dcafba540b2a670c"
    },
    "nearbyPlaces": [],
    "candidates": [
      {
        "id": "6affc8c0dcafba540b2a670c",
        "name": "Loyola High School",
        "distanceMeters": 0,
        "isInside": true,
        "hasVerifiedBoundary": true,
        "source": "MONGODB_VERIFIED"
      }
    ],
    "source": {
      "positioning": "DEVICE_GEOLOCATION",
      "geocoder": "NOMINATIM",
      "places": "MONGODB_VERIFIED"
    },
    "diagnostics": {
      "boundaryCheckCount": 5,
      "placesFoundCount": 0,
      "evaluationTimeMs": 3,
      "readingAgeMs": 4,
      "geocoded": true
    }
  }
}
```

#### `GET /api/v1/geo/landmarks` *(NEW)*
Retrieves all verified Tanzanian landmark GeoJSON boundaries and centers for client-side rendering and map overlays.

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Landmarks retrieved",
  "data": [
    {
      "_id": "6affc8c0dcafba540b2a670c",
      "name": "Loyola High School",
      "officialName": "Loyola High School Dar es Salaam",
      "category": "SCHOOL",
      "center": {
        "type": "Point",
        "coordinates": [39.2265, -6.7915]
      },
      "boundary": {
        "type": "Polygon",
        "coordinates": [ ... ]
      },
      "region": "Dar es Salaam",
      "district": "Ubungo"
    }
  ]
}
```

#### `POST /api/v1/geo/reverse`
Converts GPS coordinates into Tanzanian administrative hierarchy via OpenStreetMap Nominatim.

**Request Body:**
```json
{
  "latitude": -6.7885,
  "longitude": 39.2083
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Reverse geocode completed",
  "data": {
    "country": "Tanzania",
    "region": "Dar es Salaam",
    "district": "Ubungo",
    "ward": "Mabibo",
    "formattedAddress": "Morogoro Road, Mabibo, Ubungo, Dar es Salaam, Tanzania",
    "isGeocoded": true
  }
}
```

#### `POST /api/v1/geo/nearby-services`
Searches nearest verified service centers within radius.

**Request Body:**
```json
{
  "latitude": -6.7885,
  "longitude": 39.2083,
  "departmentId": "6aff...", 
  "centerType": "FIRE_STATION",
  "maxDistanceMeters": 25000,
  "limit": 5
}
```

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Found 1 nearby verified service center(s)",
  "data": {
    "count": 1,
    "serviceCenters": [
      {
        "serviceCenter": {
          "name": "[DEMO MOCK] Ubungo Fire & Disaster Station",
          "centerType": "FIRE_STATION",
          "region": "Dar es Salaam",
          "district": "Ubungo",
          "location": {
            "type": "Point",
            "coordinates": [39.2201, -6.7891]
          }
        },
        "directDistanceMeters": 1306,
        "directDistanceKm": 1.31,
        "roadDistanceMeters": 1640,
        "roadDistanceKm": 1.64,
        "estimatedTravelTimeSeconds": 210,
        "distanceSource": "OSRM"
      }
    ]
  }
}
```

---

### Incidents Management

#### `POST /api/v1/incidents`
Submit a new community incident report.  
**Authentication:** Required (`USER` or `ADMIN`)  
**Content-Type:** `multipart/form-data` or `application/json`

**Form Fields:**
- `incidentType`: `FIRE`, `VIOLENCE`, `THEFT`, `WATER_LEAKAGE`, `WASTE_MANAGEMENT`, `ROAD_ACCIDENT`, `MEDICAL_EMERGENCY`, `DAMAGED_INFRASTRUCTURE`, `OTHER`
- `title`: Short title (min 3 chars, max 200 chars)
- `description`: Detailed description (min 5 chars)
- `priority`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` (default: `MEDIUM`)
- `latitude`: Incident latitude (e.g. `-6.7885`)
- `longitude`: Incident longitude (e.g. `39.2083`)
- `reporterLatitude`: *(Optional)* Separate reporter's GPS latitude
- `reporterLongitude`: *(Optional)* Separate reporter's GPS longitude
- `locationDetails`: *(Optional)* Local directions / notes
- `landmark`: *(Optional)* Prominent landmark
- `region`: *(Optional)* Pre-selected region
- `district`: *(Optional)* Pre-selected district
- `media`: *(Optional)* Up to 5 image (JPEG/PNG/WebP) or video (MP4/WebM) files

**Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Incident reported successfully",
  "data": {
    "incident": {
      "trackingNumber": "MTF-2026-000001",
      "incidentType": "FIRE",
      "title": "Commercial warehouse fire outbreak",
      "status": "PENDING",
      "priority": "CRITICAL",
      "assignedDepartments": [
        {
          "name": "Fire and Rescue Services",
          "departmentCode": "FIRE_RESCUE",
          "contactPhone": "114"
        }
      ],
      "recommendedServiceCenters": [
        {
          "name": "[DEMO MOCK] Ubungo Fire & Disaster Station",
          "directDistanceMeters": 1306,
          "roadDistanceMeters": 1640,
          "estimatedTravelTimeSeconds": 210,
          "distanceSource": "OSRM"
        }
      ],
      "evidence": [
        {
          "filename": "opt_26cb7f6039bd059094c8956cbe3b2a7e.webp",
          "originalName": "photo.jpg",
          "mimeType": "image/webp",
          "path": "/uploads/images/opt_26cb7f6039bd059094c8956cbe3b2a7e.webp",
          "processed": true
        }
      ],
      "submittedAt": "2026-11-19T16:47:33.811Z"
    }
  }
}
```

#### `GET /api/v1/incidents`
Lists incidents with filtering and pagination.
- Citizens see only their own reports.
- Administrators see all reports across Tanzania.

**Query Parameters:**
`page`, `limit`, `incidentType`, `status`, `priority`, `region`, `district`, `search`

#### `GET /api/v1/incidents/my-reports`
Direct endpoint for citizens to retrieve their reports.

#### `GET /api/v1/incidents/tracking/:trackingNumber`
Public / citizen lookup by tracking code (e.g. `MTF-2026-000001`).

#### `PATCH /api/v1/incidents/:id/status` (Admin only)
Update report status (`PENDING` -> `ACKNOWLEDGED` -> `UNDER_REVIEW` -> `IN_PROGRESS` -> `RESOLVED` -> `REJECTED`).  
Triggers real-time Socket.IO event and citizen push notification.

#### `PATCH /api/v1/incidents/:id/assign` (Admin only)
Assign or reassign responsible departments.

---

### Departments

- `GET /api/v1/departments` — List active departments (can filter by `region` or `incidentType`).
- `GET /api/v1/departments/:id` — Department details.
- `POST /api/v1/departments` (Admin) — Create department.
- `PATCH /api/v1/departments/:id` (Admin) — Update department.
- `DELETE /api/v1/departments/:id` (Admin) — Soft delete/deactivate department.

---

### Service Centers

- `GET /api/v1/service-centers` — List registered service centers.
- `GET /api/v1/service-centers/nearby` — Geospatial search by coordinates.
- `GET /api/v1/service-centers/:id` — Service center details.
- `POST /api/v1/service-centers` (Admin) — Register new service center.
- `PATCH /api/v1/service-centers/:id` (Admin) — Update service center coordinates/details.
- `PATCH /api/v1/service-centers/:id/verify` (Admin) — Mark service center as officially verified (`isVerified: true`).
- `DELETE /api/v1/service-centers/:id` (Admin) — Deactivate service center.

---

### Incident Responses

- `POST /api/v1/responses` (Admin) — Post official response/reply to an incident.
- `GET /api/v1/responses/incident/:incidentId` — Retrieve all official responses for an incident.

---

### Notifications

- `GET /api/v1/notifications` — Retrieve user notifications (supports `unreadOnly=true`, `page`, `limit`).
- `PATCH /api/v1/notifications/:id/read` — Mark notification as read.
- `PATCH /api/v1/notifications/read-all` — Mark all notifications as read.

---

### Admin Dashboard & Analytics

*(Admin role required for all)*
- `GET /api/v1/admin/dashboard/overview` — High-level KPI summary (total incidents, status breakdowns, resolution rate, registered citizens, active departments).
- `GET /api/v1/admin/dashboard/incidents-by-category` — Aggregation grouped by `incidentType`.
- `GET /api/v1/admin/dashboard/incidents-by-region` — Aggregation grouped by Tanzanian administrative `region`.
- `GET /api/v1/admin/dashboard/recent-incidents` — 10 most recent incidents with reporter info.
- `GET /api/v1/admin/dashboard/audit-logs` — Administrative audit trail of status updates, center verifications, and department edits.

---

## 5. Real-Time Socket.IO Events

Connect to Socket.IO at `http://localhost:5000` with optional JWT handshake auth:

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  auth: { token: 'YOUR_JWT_TOKEN' }
});

// Admin room listens for incoming reports:
socket.on('incident:new', (data) => {
  console.log('New Incident Reported:', data.trackingNumber, data.incidentType, data.region);
});

// Citizens listen for updates to their own reports:
socket.on('incident:updated', (data) => {
  console.log('Incident Status Changed:', data.trackingNumber, data.newStatus);
});

// Department assignment broadcast:
socket.on('incident:assigned', (data) => {
  console.log('Department Assigned:', data.departments);
});

// Administrator response:
socket.on('response:new', (data) => {
  console.log('New Admin Response:', data.message);
});

// Direct user notification:
socket.on('notification:new', (notification) => {
  console.log('Notification:', notification.title, notification.message);
});
```
