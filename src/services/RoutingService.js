import { env } from '../config/environment.js';
import { validateLatLng, detectProbableSwap, haversineMeters } from '../utils/coordinates.js';
import { logger } from '../utils/logger.js';

/**
 * Build a verified Google Maps directions deep link from explicit source & destination.
 * Never omits origin so Google Maps always renders the exact Source -> Destination route.
 */
export function buildGoogleMapsDirectionsUrl(source, destination) {
  if (!source || !destination) return null;
  const s = validateLatLng(source.lat, source.lng);
  const d = validateLatLng(destination.lat, destination.lng);
  if (!s.isValid || !d.isValid) return null;
  return `https://www.google.com/maps/dir/?api=1&origin=${s.latitude},${s.longitude}&destination=${d.latitude},${d.longitude}&travelmode=driving`;
}

/**
 * Strictly validate an endpoint `{ label, lat, lng }`.
 * Rejects missing values, out-of-range numbers, null-island (0,0), and swapped [lng, lat] pairs.
 */
export function validateRouteEndpoint(endpoint, role = 'endpoint') {
  if (!endpoint || typeof endpoint !== 'object') {
    return { isValid: false, error: `Missing ${role} object (expected { label, lat, lng })` };
  }
  const lat = endpoint.lat ?? endpoint.latitude;
  const lng = endpoint.lng ?? endpoint.lon ?? endpoint.longitude;

  const v = validateLatLng(lat, lng);
  if (!v.isValid) {
    return { isValid: false, error: `Invalid ${role} coordinates: ${v.errors.join('; ')}` };
  }

  if (detectProbableSwap(v.latitude, v.longitude)) {
    return {
      isValid: false,
      error: `Invalid ${role} coordinates: latitude (${v.latitude}) and longitude (${v.longitude}) appear to be swapped`
    };
  }

  return {
    isValid: true,
    point: {
      label: typeof endpoint.label === 'string' && endpoint.label.trim() ? endpoint.label.trim() : role === 'source' ? 'Source' : 'Destination',
      lat: v.latitude,
      lng: v.longitude
    }
  };
}

/**
 * Format an OSRM maneuver into a concise human-readable turn instruction.
 */
function formatOsrmStep(step) {
  const m = step.maneuver || {};
  const street = step.name && step.name.trim() ? step.name.trim() : '';
  const type = m.type || 'continue';
  const modifier = m.modifier ? m.modifier.replace(/_/g, ' ') : '';

  let instruction;
  if (type === 'depart') {
    instruction = street ? `Head out on ${street}` : 'Depart from source';
  } else if (type === 'arrive') {
    instruction = street ? `Arrive at ${street}` : 'Arrive at destination';
  } else if (type === 'roundabout' || type === 'rotary') {
    instruction = street ? `Enter roundabout and continue onto ${street}` : 'Take the roundabout';
  } else if (type === 'turn' || type === 'end of road' || type === 'fork' || type === 'merge') {
    instruction = `Turn ${modifier || 'ahead'}${street ? ` onto ${street}` : ''}`;
  } else {
    instruction = street ? `Continue on ${street}` : `Continue ${modifier}`.trim();
  }

  return {
    instruction: instruction.trim(),
    distanceMeters: Math.round(step.distance || 0),
    durationSeconds: Math.round(step.duration || 0),
    name: street || null,
    type,
    modifier: m.modifier || null
  };
}

/**
 * Format an OpenRouteService step into the same unified step shape.
 */
function formatOrsStep(step) {
  return {
    instruction: step.instruction || 'Continue',
    distanceMeters: Math.round(step.distance || 0),
    durationSeconds: Math.round(step.duration || 0),
    name: step.name && step.name !== '-' ? step.name : null,
    type: String(step.type ?? ''),
    modifier: null
  };
}

export class RoutingService {
  /**
   * Fetch a real road route from OSRM.
   */
  static async _fetchOsrm(source, destination, timeoutMs) {
    const coords = `${source.lng},${source.lat};${destination.lng},${destination.lat}`;
    const url = `${env.OSRM_BASE_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`OSRM HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data.code !== 'Ok' || !Array.isArray(data.routes) || data.routes.length === 0) {
        throw new Error(`OSRM returned code "${data.code || 'UNKNOWN'}"`);
      }

      const route = data.routes[0];
      if (!route.geometry || route.geometry.type !== 'LineString' || !Array.isArray(route.geometry.coordinates) || route.geometry.coordinates.length < 2) {
        throw new Error('OSRM returned invalid or empty route geometry');
      }

      const distanceMeters = Math.round(route.distance);
      const durationSeconds = Math.max(0, Math.round(route.duration));
      const legSteps = (route.legs || []).flatMap((leg) => (leg.steps || []).map(formatOsrmStep));

      return {
        provider: 'OSRM',
        distanceMeters,
        distanceKm: Number((distanceMeters / 1000).toFixed(2)),
        durationSeconds,
        etaMinutes: Math.max(1, Math.round(durationSeconds / 60)),
        geometry: route.geometry,
        steps: legSteps
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Fetch a real road route from OpenRouteService (requires ORS_API_KEY).
   */
  static async _fetchOrs(source, destination, timeoutMs) {
    if (!env.ORS_API_KEY) {
      throw new Error('ORS_API_KEY is not configured');
    }
    const url = `${env.ORS_BASE_URL}/v2/directions/driving-car/geojson`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': env.ORS_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          coordinates: [
            [source.lng, source.lat],
            [destination.lng, destination.lat]
          ],
          instructions: true
        }),
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`OpenRouteService HTTP ${response.status}`);
      }
      const data = await response.json();
      const feature = data?.features?.[0];
      const summary = feature?.properties?.summary;
      if (!feature?.geometry || feature.geometry.type !== 'LineString' || !summary) {
        throw new Error('OpenRouteService returned invalid GeoJSON route');
      }

      const distanceMeters = Math.round(summary.distance);
      const durationSeconds = Math.max(0, Math.round(summary.duration));
      const steps = (feature.properties.segments || []).flatMap((seg) => (seg.steps || []).map(formatOrsStep));

      return {
        provider: 'OPENROUTESERVICE',
        distanceMeters,
        distanceKm: Number((distanceMeters / 1000).toFixed(2)),
        durationSeconds,
        etaMinutes: Math.max(1, Math.round(durationSeconds / 60)),
        geometry: feature.geometry,
        steps
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Compute a validated, single-source-of-truth route payload.
   *
   * STRICT RULES:
   * - Never fabricates road distance or ETA with a Haversine multiplier or ML model.
   * - Validates and rejects swapped/out-of-range/missing coordinates.
   * - When routing fails, returns `isApproximate: true`, `distanceMeters: null`,
   *   `durationSeconds: null`, `geometry: null`, and a clear `routingError`.
   *
   * @param {Object} params
   * @param {{ label?: string, lat: number, lng: number }} params.source
   * @param {{ label?: string, lat: number, lng: number }} params.destination
   * @param {Object} [options]
   * @param {string} [options.provider] - Override provider ('osrm' | 'ors')
   * @param {number} [options.timeoutMs] - Override request timeout
   * @param {Function} [options.fetchFn] - Optional injectable route fetcher (for testing)
   */
  static async computeRoute({ source, destination }, options = {}) {
    const srcVal = validateRouteEndpoint(source, 'source');
    if (!srcVal.isValid) {
      const err = new Error(srcVal.error);
      err.statusCode = 400;
      throw err;
    }
    const dstVal = validateRouteEndpoint(destination, 'destination');
    if (!dstVal.isValid) {
      const err = new Error(dstVal.error);
      err.statusCode = 400;
      throw err;
    }

    const src = srcVal.point;
    const dst = dstVal.point;
    const timeoutMs = options.timeoutMs || env.ROUTING_TIMEOUT_MS || 6000;
    const preferred = (options.provider || env.ROUTING_PROVIDER || 'osrm').toLowerCase();
    const googleMapsUrl = buildGoogleMapsDirectionsUrl(src, dst);

    // Direct great-circle distance strictly for informational reference (NEVER used as road route/ETA)
    const directDistanceMeters = Math.round(haversineMeters(src.lat, src.lng, dst.lat, dst.lng));
    const directDistanceKm = Number((directDistanceMeters / 1000).toFixed(2));

    let routeResult = null;
    const errors = [];

    if (typeof options.fetchFn === 'function') {
      try {
        routeResult = await options.fetchFn(src, dst);
      } catch (err) {
        errors.push(err.message || 'Routing fetcher failed');
      }
    } else {
      const attempts = preferred === 'ors'
        ? ['ors', 'osrm']
        : env.ORS_API_KEY
          ? ['osrm', 'ors']
          : ['osrm'];

      for (const providerKey of attempts) {
        try {
          if (providerKey === 'ors') {
            routeResult = await this._fetchOrs(src, dst, timeoutMs);
          } else {
            routeResult = await this._fetchOsrm(src, dst, timeoutMs);
          }
          break;
        } catch (err) {
          errors.push(`${providerKey.toUpperCase()}: ${err.message}`);
          logger.warn(`[RoutingService] ${providerKey.toUpperCase()} routing failed: ${err.message}`);
        }
      }
    }

    if (routeResult) {
      return {
        source: src,
        destination: dst,
        distanceMeters: routeResult.distanceMeters,
        distanceKm: routeResult.distanceKm,
        durationSeconds: routeResult.durationSeconds,
        etaMinutes: routeResult.etaMinutes,
        geometry: routeResult.geometry,
        steps: routeResult.steps || [],
        provider: routeResult.provider,
        distanceSource: routeResult.provider,
        isApproximate: false,
        routingError: null,
        googleMapsUrl,
        // Backward compatibility fields (strictly matching the SAME real routing call)
        directDistanceMeters,
        directDistanceKm,
        roadDistanceMeters: routeResult.distanceMeters,
        roadDistanceKm: routeResult.distanceKm,
        estimatedTravelTimeSeconds: routeResult.durationSeconds,
        routeGeometry: routeResult.geometry,
        routingNote: `Real road route (${routeResult.provider})`
      };
    }

    // Routing unavailable: NEVER silently invent road distance or ETA
    const routingError = errors.join(' | ') || 'Routing API unavailable';
    return {
      source: src,
      destination: dst,
      distanceMeters: null,
      distanceKm: null,
      durationSeconds: null,
      etaMinutes: null,
      geometry: null,
      steps: [],
      provider: 'NONE',
      distanceSource: 'UNAVAILABLE',
      isApproximate: true,
      routingError,
      googleMapsUrl,
      // Backward compatibility fields — explicitly null for road metrics when routing fails
      directDistanceMeters,
      directDistanceKm,
      roadDistanceMeters: null,
      roadDistanceKm: null,
      estimatedTravelTimeSeconds: null,
      routeGeometry: null,
      routingNote: `Approximate (routing unavailable): ${routingError}`
    };
  }

  /**
   * Backward-compatible wrapper used by NearbyServiceCenterService.
   * Delegates directly to computeRoute() so there is only ONE routing implementation.
   */
  static async calculateDistanceAndRouting(startLat, startLon, destLat, destLon, labels = {}) {
    return this.computeRoute({
      source: { label: labels.sourceLabel || 'Incident Location', lat: startLat, lng: startLon },
      destination: { label: labels.destinationLabel || 'Service Center', lat: destLat, lng: destLon }
    });
  }
}
