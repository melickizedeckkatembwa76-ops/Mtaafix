import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import request from 'supertest';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point, polygon } from '@turf/helpers';

import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { env } from '../src/config/environment.js';
import {
  toGeoJSONPoint,
  fromGeoJSONPoint,
  toLeafletLatLng,
  geoJSONRingToLeaflet,
  validateLatLng,
  detectProbableSwap,
  validateDeviceReading,
  classifyAccuracy,
  haversineMeters
} from '../src/utils/coordinates.js';
import { deriveAdminHierarchy, canonicalRegion } from '../src/utils/tanzaniaAdmin.js';
import { calculateHaversineDistance } from '../src/utils/distanceCalculator.js';
import { LocationResolutionService } from '../src/services/LocationResolutionService.js';
import { GeolocationService } from '../src/services/GeolocationService.js';
import { PlaceSearchService } from '../src/services/PlaceSearchService.js';
import { PythonGeoMLClient } from '../src/services/PythonGeoMLClient.js';
import { LocationSearchFeedback } from '../src/models/LocationSearchFeedback.js';

describe('MTAAFIX Location Intelligence & Geospatial Engine Tests', () => {
  let app;
  let pyProc = null;
  let adminToken = '';
  let createdFeedbackId = null;

  before(async () => {
    await connectDatabase();
    app = createApp();

    // Ensure Python geospatial service is reachable on GEO_ML_SERVICE_URL (start ephemeral instance if not already running)
    const health = await PythonGeoMLClient.checkHealth();
    if (!health.reachable) {
      const pyUrl = new URL(env.GEO_ML_SERVICE_URL);
      pyProc = spawn('geospatial\\.venv\\Scripts\\python.exe', ['geospatial\\server.py'], {
        env: {
          ...process.env,
          GEO_ML_HOST: pyUrl.hostname,
          GEO_ML_PORT: pyUrl.port || '8001'
        },
        stdio: 'ignore'
      });
      for (let i = 0; i < 25; i++) {
        await new Promise((r) => setTimeout(r, 200));
        const h = await PythonGeoMLClient.checkHealth();
        if (h.reachable) break;
      }
    }

    // Login as seeded admin to test protected endpoints
    const loginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
    if (loginRes.status === 200) {
      adminToken = loginRes.body.data.token;
    }
  });

  after(async () => {
    if (createdFeedbackId) {
      await LocationSearchFeedback.deleteOne({ _id: createdFeedbackId }).catch(() => {});
    }
    if (pyProc) {
      pyProc.kill();
    }
    await disconnectDatabase();
  });

  it('1. Coordinate conversions (Browser <-> GeoJSON <-> Leaflet)', () => {
    const browser = { latitude: -6.8029725, longitude: 39.2218501 };
    const geoJson = toGeoJSONPoint(browser.latitude, browser.longitude);
    assert.deepEqual(geoJson, { type: 'Point', coordinates: [39.2218501, -6.8029725] });

    const roundTrip = fromGeoJSONPoint(geoJson);
    assert.equal(roundTrip.latitude, browser.latitude);
    assert.equal(roundTrip.longitude, browser.longitude);

    const leaflet = toLeafletLatLng(browser.latitude, browser.longitude);
    assert.deepEqual(leaflet, [-6.8029725, 39.2218501]);

    const ring = geoJSONRingToLeaflet([[39.219, -6.8], [39.224, -6.8]]);
    assert.deepEqual(ring, [[-6.8, 39.219], [-6.8, 39.224]]);

    assert.throws(() => toGeoJSONPoint(0, 0), RangeError);
    assert.throws(() => toGeoJSONPoint(-95, 39.2), RangeError);
    assert.throws(() => toGeoJSONPoint(-6.8, 195), RangeError);
  });

  it('2. GPS validation, probable swap detection, and Morogoro vs Dar es Salaam separation', () => {
    assert.equal(validateLatLng(-6.8029725, 39.2218501).isValid, true);
    assert.equal(validateLatLng('abc', 39.2).isValid, false);
    // Swapped Dar es Salaam coords (lat=39.2, lon=-6.8) -> detected as probable swap
    assert.equal(detectProbableSwap(39.2218, -6.8029), true);
    assert.equal(GeolocationService.validateCoordinates(39.2218, -6.8029).isValid, false);

    // Coastal Zone is a multi-region zone containing Dar es Salaam AND Morogoro; never treat it as a region
    assert.equal(canonicalRegion('Coastal Zone'), null);
    const morogoro = deriveAdminHierarchy({ state: 'Morogoro', county: 'Morogoro Urban' });
    assert.equal(morogoro.region, 'Morogoro');
    const dar = deriveAdminHierarchy({ state: 'Coastal Zone', city: 'Dar es Salaam', city_district: 'Ubungo Municipal' });
    assert.equal(dar.region, 'Dar es Salaam');
    assert.equal(dar.district, 'Ubungo');
    // Coastal Zone without Dar es Salaam city must leave region null, never guess Dar/Morogoro
    const ambZone = deriveAdminHierarchy({ state: 'Coastal Zone' });
    assert.equal(ambZone.region, null);
  });

  it('3. Stale GPS reading rejection and accuracy classification', () => {
    assert.equal(classifyAccuracy(10), 'HIGH');
    assert.equal(classifyAccuracy(20), 'HIGH');
    assert.equal(classifyAccuracy(35), 'GOOD');
    assert.equal(classifyAccuracy(50), 'GOOD');
    assert.equal(classifyAccuracy(75), 'LIMITED');
    assert.equal(classifyAccuracy(100), 'LIMITED');
    assert.equal(classifyAccuracy(180), 'LOW');
    assert.equal(LocationResolutionService.classifyAccuracy(150), 'LOW');

    const stale = validateDeviceReading(
      { latitude: -6.8029, longitude: 39.2218, accuracyMeters: 15, timestamp: Date.now() - 300000 },
      { maxAgeMs: 120000 }
    );
    assert.equal(stale.isValid, false);
    assert.ok(stale.errors.some((e) => e.toLowerCase().includes('stale')));

    const fresh = validateDeviceReading(
      { latitude: -6.8029, longitude: 39.2218, accuracyMeters: 15, timestamp: Date.now() - 2000 },
      { maxAgeMs: 120000 }
    );
    assert.equal(fresh.isValid, true);
  });

  it('4. Geospatial Haversine distance calculations', () => {
    // NIT (-6.8029725, 39.2218501) to Loyola (-6.8148511, 39.2317281) ~ 1.71 km
    const meters = haversineMeters(-6.8029725, 39.2218501, -6.8148511, 39.2317281);
    assert.ok(meters > 1600 && meters < 1850, `Expected ~1710m, got ${meters}`);

    const distObj = calculateHaversineDistance(-6.8029725, 39.2218501, -6.8148511, 39.2317281);
    assert.ok(distObj.directDistanceKm > 1.6 && distObj.directDistanceKm < 1.85);
  });

  it('5-9. Place search, alias matching (NIT), typo matching, ML ranking, and ambiguity handling', async () => {
    // Test using includePhoton: false to ensure deterministic fast tests against seeded MongoDB + Python ML
    const nitSearch = await PlaceSearchService.searchPlaces({ q: 'NIT', includePhoton: false });
    assert.ok(nitSearch.candidates.length > 0);
    assert.equal(nitSearch.candidates[0].externalId, 'way/363910319');
    assert.ok(Math.abs(nitSearch.candidates[0].latitude - -6.8029725) < 1e-5);
    assert.ok(Math.abs(nitSearch.candidates[0].longitude - 39.2218501) < 1e-5);

    const typoSearch = await PlaceSearchService.searchPlaces({ q: 'National Institute Transport', includePhoton: false });
    assert.equal(typoSearch.candidates[0].externalId, 'way/363910319');

    const loyolaSearch = await PlaceSearchService.searchPlaces({ q: 'Loyola High School', includePhoton: false });
    assert.equal(loyolaSearch.candidates[0].externalId, 'way/363008694');
    assert.ok(Math.abs(loyolaSearch.candidates[0].latitude - -6.8148511) < 1e-5);

    const mabiboSearch = await PlaceSearchService.searchPlaces({ q: 'Mabibo', includePhoton: false });
    assert.ok(mabiboSearch.candidates.length >= 2, 'Mabibo should return ward + institutions in Mabibo');
    assert.equal(mabiboSearch.candidates[0].name, 'Mabibo');

    // Non-existent place must return empty candidates and never fabricate coordinates
    const missing = await PlaceSearchService.searchPlaces({ q: 'ZzzNonexistentPlace99999', includePhoton: false });
    assert.equal(missing.candidates.length, 0);
    assert.ok(missing.emptyResultMessage);
  });

  it('10. Point-in-polygon validation (INSIDE NIT vs NEAR NIT)', async () => {
    const loyolaPoly = polygon([
      [
        [39.2298598, -6.8130078],
        [39.2329445, -6.8130078],
        [39.2329445, -6.816439],
        [39.2298598, -6.816439],
        [39.2298598, -6.8130078]
      ]
    ]);
    assert.equal(booleanPointInPolygon(point([39.2317281, -6.8148511]), loyolaPoly), true);
    assert.equal(booleanPointInPolygon(point([39.2218501, -6.8029725]), loyolaPoly), false);

    // Inside NIT via LocationResolutionService
    const insideNit = await LocationResolutionService.resolveLocation({
      latitude: -6.8029725,
      longitude: 39.2218501,
      accuracyMeters: 12,
      timestamp: Date.now()
    });
    assert.equal(insideNit.nearestLandmark.locationStatus, 'INSIDE');
    assert.equal(insideNit.nearestLandmark.displayLabel, 'INSIDE NATIONAL INSTITUTE OF TRANSPORT');
    assert.equal(insideNit.administrativeLocation.ward, 'Mabibo');
    assert.equal(insideNit.administrativeLocation.district, 'Ubungo');
    assert.equal(insideNit.administrativeLocation.region, 'Dar es Salaam');

    // Outside NIT polygon (~250m north) -> NEAR, never INSIDE
    const nearNit = await LocationResolutionService.resolveLocation({
      latitude: -6.7985,
      longitude: 39.22185,
      accuracyMeters: 15,
      timestamp: Date.now()
    });
    assert.equal(nearNit.nearestLandmark.locationStatus, 'NEAR');
    assert.equal(nearNit.nearestLandmark.displayLabel, 'NEAR NATIONAL INSTITUTE OF TRANSPORT');

    // Morogoro coordinates must NOT resolve to Dar es Salaam
    const morogoroRes = await LocationResolutionService.resolveLocation({
      latitude: -6.8211,
      longitude: 37.6656,
      accuracyMeters: 18,
      timestamp: Date.now()
    });
    assert.notEqual(morogoroRes.administrativeLocation.region, 'Dar es Salaam');
  });

  it('11-12. Python ML microservice communication & MongoDB 2dsphere nearby-landmarks', async () => {
    const pyHealth = await PythonGeoMLClient.checkHealth();
    assert.equal(pyHealth.reachable, true, 'Python FastAPI/HTTP ML service should be reachable during tests');
    assert.equal(pyHealth.status, 'UP');

    const nearbyRes = await request(app)
      .get('/api/v1/geo/nearby-landmarks')
      .query({ latitude: -6.8029725, longitude: 39.2218501, radiusMeters: 3000 });
    assert.equal(nearbyRes.status, 200);
    assert.equal(nearbyRes.body.success, true);
    assert.ok(nearbyRes.body.data.landmarks.length >= 2);
    assert.equal(nearbyRes.body.data.nearestLandmark.locationStatus, 'INSIDE');
  });

  it('13. Express API responses (/geo/search, /geo/resolve, /geo/current-location, /geo/search-feedback, /geo/diagnostics)', async () => {
    // 1. GET /api/v1/geo/search
    const searchRes = await request(app)
      .get('/api/v1/geo/search')
      .query({ q: 'NIT', includePhoton: 'false' });
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.candidates[0].externalId, 'way/363910319');

    // 2. POST /api/v1/geo/resolve
    const resolveRes = await request(app)
      .post('/api/v1/geo/resolve')
      .send({ latitude: -6.8148511, longitude: 39.2317281, accuracyMeters: 10 });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.nearestLandmark.locationStatus, 'INSIDE');

    // 3. POST /api/v1/geo/current-location rejects stale GPS and accepts fresh GPS
    const staleRes = await request(app)
      .post('/api/v1/geo/current-location')
      .send({ latitude: -6.8029725, longitude: 39.2218501, accuracyMeters: 15, timestamp: Date.now() - 600000 });
    assert.equal(staleRes.status, 400);

    const freshRes = await request(app)
      .post('/api/v1/geo/current-location')
      .send({ latitude: -6.8029725, longitude: 39.2218501, accuracyMeters: 15, timestamp: Date.now() });
    assert.equal(freshRes.status, 200);
    assert.equal(freshRes.body.data.accuracyClass, 'HIGH');

    // 4. POST /api/v1/geo/search-feedback
    const fbRes = await request(app)
      .post('/api/v1/geo/search-feedback')
      .send({
        query: 'NIT',
        selectedExternalId: 'way/363910319',
        selectedCandidate: {
          candidateId: 'osm:way/363910319',
          name: 'National Institute of Transport (NIT)',
          latitude: -6.8029725,
          longitude: 39.2218501,
          source: 'OPENSTREETMAP',
          isVerified: true
        },
        feedbackType: 'USER_SELECTION'
      });
    assert.equal(fbRes.status, 201);
    assert.ok(fbRes.body.data.feedbackId);
    createdFeedbackId = fbRes.body.data.feedbackId;

    // 5. Protected GET /api/v1/geo/diagnostics (401 unauthenticated, 200 admin)
    const unauthDiag = await request(app).get('/api/v1/geo/diagnostics');
    assert.equal(unauthDiag.status, 401);

    if (adminToken) {
      const adminDiag = await request(app)
        .get('/api/v1/geo/diagnostics')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(adminDiag.status, 200);
      assert.equal(adminDiag.body.data.mongodb.geospatialQueryHealth, 'HEALTHY');
      assert.equal(adminDiag.body.data.pythonService.reachable, true);
    }
  });
});
