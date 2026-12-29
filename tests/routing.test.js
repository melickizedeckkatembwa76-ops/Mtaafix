import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';

import geoRoutes from '../src/routes/geoRoutes.js';
import {
  RoutingService,
  validateRouteEndpoint,
  buildGoogleMapsDirectionsUrl
} from '../src/services/RoutingService.js';
import { haversineMeters } from '../src/utils/coordinates.js';

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/geo', geoRoutes);
  return app;
}

// Real Dar es Salaam coordinates verified against OpenStreetMap
const LOYOLA_HIGH_SCHOOL = {
  label: 'Loyola High School',
  lat: -6.8148511,
  lng: 39.2317281
};

const UBUNGO_MUNICIPAL_COUNCIL = {
  label: 'Ubungo Municipal Council',
  lat: -6.7885,
  lng: 39.2083
};

describe('GPS Dispatch & Real Routing Service Tests (Dar es Salaam)', () => {
  it('1. Rejects swapped [lng, lat], out-of-range, null-island, and missing endpoints', () => {
    const valid = validateRouteEndpoint(LOYOLA_HIGH_SCHOOL, 'source');
    assert.equal(valid.isValid, true);
    assert.equal(valid.point.label, 'Loyola High School');

    // Swapped [lng, lat]
    const swapped = validateRouteEndpoint(
      { label: 'Swapped Loyola', lat: 39.2317281, lng: -6.8148511 },
      'source'
    );
    assert.equal(swapped.isValid, false);
    assert.match(swapped.error, /swapped/i);

    // Out of range
    const outOfRange = validateRouteEndpoint({ label: 'Bad', lat: -95, lng: 39.2 }, 'destination');
    assert.equal(outOfRange.isValid, false);

    // Null-island (0, 0)
    const nullIsland = validateRouteEndpoint({ label: 'Zero', lat: 0, lng: 0 }, 'source');
    assert.equal(nullIsland.isValid, false);

    // Missing object
    assert.equal(validateRouteEndpoint(null, 'source').isValid, false);
  });

  it('2. Builds verified Google Maps deep link containing BOTH origin and destination', () => {
    const url = buildGoogleMapsDirectionsUrl(LOYOLA_HIGH_SCHOOL, UBUNGO_MUNICIPAL_COUNCIL);
    assert.ok(url.includes(`origin=${LOYOLA_HIGH_SCHOOL.lat},${LOYOLA_HIGH_SCHOOL.lng}`));
    assert.ok(url.includes(`destination=${UBUNGO_MUNICIPAL_COUNCIL.lat},${UBUNGO_MUNICIPAL_COUNCIL.lng}`));
    assert.ok(url.includes('travelmode=driving'));
  });

  it('3. Unified contract returns consistent source, destination, distanceKm, etaMinutes, and aligned polyline endpoints', async () => {
    // Deterministic routing response matching OSRM road geometry endpoints
    const mockRoadRoute = async (src, dst) => ({
      provider: 'OSRM',
      distanceMeters: 4820,
      distanceKm: 4.82,
      durationSeconds: 720,
      etaMinutes: 12,
      geometry: {
        type: 'LineString',
        coordinates: [
          [src.lng, src.lat],
          [39.2245, -6.8050],
          [39.2160, -6.7960],
          [dst.lng, dst.lat]
        ]
      },
      steps: [
        { instruction: 'Head out on Morogoro Road', distanceMeters: 2100, durationSeconds: 320, name: 'Morogoro Road', type: 'depart', modifier: null },
        { instruction: 'Arrive at destination', distanceMeters: 0, durationSeconds: 0, name: 'Ubungo Municipal Council', type: 'arrive', modifier: null }
      ]
    });

    const route = await RoutingService.computeRoute(
      { source: LOYOLA_HIGH_SCHOOL, destination: UBUNGO_MUNICIPAL_COUNCIL },
      { fetchFn: mockRoadRoute }
    );

    assert.equal(route.isApproximate, false);
    assert.equal(route.provider, 'OSRM');
    assert.deepEqual(route.source, LOYOLA_HIGH_SCHOOL);
    assert.deepEqual(route.destination, UBUNGO_MUNICIPAL_COUNCIL);
    assert.equal(route.distanceKm, Number((route.distanceMeters / 1000).toFixed(2)));
    assert.equal(route.etaMinutes, Math.round(route.durationSeconds / 60));
    assert.ok(route.steps.length === 2);

    // Verify polyline endpoints strictly align with markers (tolerance < 50m)
    const [startLng, startLat] = route.geometry.coordinates[0];
    const [endLng, endLat] = route.geometry.coordinates[route.geometry.coordinates.length - 1];
    assert.ok(haversineMeters(startLat, startLng, LOYOLA_HIGH_SCHOOL.lat, LOYOLA_HIGH_SCHOOL.lng) < 50);
    assert.ok(haversineMeters(endLat, endLng, UBUNGO_MUNICIPAL_COUNCIL.lat, UBUNGO_MUNICIPAL_COUNCIL.lng) < 50);

    // Backward-compat fields MUST match real route values
    assert.equal(route.roadDistanceMeters, route.distanceMeters);
    assert.equal(route.estimatedTravelTimeSeconds, route.durationSeconds);
  });

  it('4. On routing outage, NEVER silently fabricates 1.28x road distance or fake ETA', async () => {
    const failingFetcher = async () => {
      throw new Error('Upstream OSRM timeout');
    };

    const route = await RoutingService.computeRoute(
      { source: LOYOLA_HIGH_SCHOOL, destination: UBUNGO_MUNICIPAL_COUNCIL },
      { fetchFn: failingFetcher }
    );

    assert.equal(route.isApproximate, true);
    assert.equal(route.provider, 'NONE');
    assert.equal(route.distanceSource, 'UNAVAILABLE');
    assert.equal(route.distanceMeters, null);
    assert.equal(route.distanceKm, null);
    assert.equal(route.durationSeconds, null);
    assert.equal(route.etaMinutes, null);
    assert.equal(route.roadDistanceMeters, null);
    assert.equal(route.geometry, null);
    assert.match(route.routingError, /timeout/i);
    assert.ok(route.googleMapsUrl.includes('origin='));
    assert.ok(route.googleMapsUrl.includes('destination='));
  });

  it('5. Rejects swapped coordinates in computeRoute with statusCode 400', async () => {
    await assert.rejects(
      () =>
        RoutingService.computeRoute({
          source: { label: 'Swapped', lat: 39.2317281, lng: -6.8148511 },
          destination: UBUNGO_MUNICIPAL_COUNCIL
        }),
      (err) => err.statusCode === 400 && /swapped/i.test(err.message)
    );
  });

  it('6. POST /api/v1/geo/route returns 400 on swapped coords and 200 with unified payload on real Dar coords', async () => {
    const app = createTestApp();

    // Swapped coordinates must be rejected with HTTP 400
    const badRes = await request(app)
      .post('/api/v1/geo/route')
      .send({
        source: { label: 'Bad Source', lat: 39.2317281, lng: -6.8148511 },
        destination: UBUNGO_MUNICIPAL_COUNCIL
      });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.success, false);

    // Real Dar es Salaam coordinates (works whether external OSRM is reachable or offline)
    const okRes = await request(app)
      .post('/api/v1/geo/route')
      .send({
        source: LOYOLA_HIGH_SCHOOL,
        destination: UBUNGO_MUNICIPAL_COUNCIL
      });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.success, true);

    const data = okRes.body.data;
    assert.deepEqual(data.source, LOYOLA_HIGH_SCHOOL);
    assert.deepEqual(data.destination, UBUNGO_MUNICIPAL_COUNCIL);
    assert.ok(data.googleMapsUrl.includes(`origin=${LOYOLA_HIGH_SCHOOL.lat},${LOYOLA_HIGH_SCHOOL.lng}`));
    assert.ok(data.googleMapsUrl.includes(`destination=${UBUNGO_MUNICIPAL_COUNCIL.lat},${UBUNGO_MUNICIPAL_COUNCIL.lng}`));

    if (!data.isApproximate) {
      // Live OSRM succeeded: verify polyline endpoints are within 1km of markers (road snapping)
      const [sLng, sLat] = data.geometry.coordinates[0];
      const [eLng, eLat] = data.geometry.coordinates[data.geometry.coordinates.length - 1];
      assert.ok(data.distanceKm > 2 && data.distanceKm < 15, `Unexpected distanceKm: ${data.distanceKm}`);
      assert.ok(haversineMeters(sLat, sLng, LOYOLA_HIGH_SCHOOL.lat, LOYOLA_HIGH_SCHOOL.lng) < 1000);
      assert.ok(haversineMeters(eLat, eLng, UBUNGO_MUNICIPAL_COUNCIL.lat, UBUNGO_MUNICIPAL_COUNCIL.lng) < 1000);
    } else {
      // External OSRM unreachable: verify honest null road metrics
      assert.equal(data.distanceMeters, null);
      assert.equal(data.geometry, null);
    }
  });
});
