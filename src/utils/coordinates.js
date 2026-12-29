/**
 * MTAAFIX coordinate conventions — single source of truth.
 *
 *   Browser Geolocation : { latitude, longitude }
 *   GeoJSON / MongoDB   : { type: 'Point', coordinates: [longitude, latitude] }
 *   Leaflet             : [latitude, longitude]
 *
 * Every conversion between these formats MUST go through this module so that
 * latitude/longitude can never be silently swapped.
 */

export const EARTH_RADIUS_METERS = 6371008.8;

// Approximate Tanzania bounding box (mainland + Zanzibar + Pemba + Mafia), used ONLY
// for informational validation. It is never used to force or alter coordinates.
export const TANZANIA_BBOX = Object.freeze({
  minLon: 29.3,
  minLat: -11.8,
  maxLon: 40.6,
  maxLat: -0.95
});

function toNumber(value) {
  if (value === null || value === undefined || value === '') return NaN;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Validate a latitude / longitude pair.
 * @returns {{ isValid: boolean, latitude?: number, longitude?: number, errors: string[] }}
 */
export function validateLatLng(latitude, longitude) {
  const lat = toNumber(latitude);
  const lon = toNumber(longitude);
  const errors = [];

  if (Number.isNaN(lat)) errors.push('Latitude must be a finite number');
  if (Number.isNaN(lon)) errors.push('Longitude must be a finite number');
  if (!Number.isNaN(lat) && (lat < -90 || lat > 90)) errors.push('Latitude must be between -90 and 90');
  if (!Number.isNaN(lon) && (lon < -180 || lon > 180)) errors.push('Longitude must be between -180 and 180');
  if (!Number.isNaN(lat) && !Number.isNaN(lon) && lat === 0 && lon === 0) {
    errors.push('Coordinates (0, 0) are a null-island placeholder, not a real position');
  }

  if (errors.length) return { isValid: false, errors };
  return { isValid: true, latitude: lat, longitude: lon, errors: [] };
}

export function isWithinTanzaniaBBox(latitude, longitude) {
  return (
    latitude >= TANZANIA_BBOX.minLat &&
    latitude <= TANZANIA_BBOX.maxLat &&
    longitude >= TANZANIA_BBOX.minLon &&
    longitude <= TANZANIA_BBOX.maxLon
  );
}

/**
 * Detect a probable latitude/longitude swap for Tanzanian data: the given pair is
 * outside Tanzania, but the swapped pair falls inside it. Detection only — callers
 * decide what to do (we reject; we never auto-correct).
 */
export function detectProbableSwap(latitude, longitude) {
  const lat = toNumber(latitude);
  const lon = toNumber(longitude);
  if (Number.isNaN(lat) || Number.isNaN(lon)) return false;
  return !isWithinTanzaniaBBox(lat, lon) && Math.abs(lon) <= 90 && isWithinTanzaniaBBox(lon, lat);
}

/** Browser {latitude, longitude} -> GeoJSON Point ([lon, lat]). Throws on invalid input. */
export function toGeoJSONPoint(latitude, longitude) {
  const v = validateLatLng(latitude, longitude);
  if (!v.isValid) throw new RangeError(`Invalid coordinates: ${v.errors.join('; ')}`);
  return { type: 'Point', coordinates: [v.longitude, v.latitude] };
}

/** GeoJSON Point -> { latitude, longitude }. Throws on invalid input. */
export function fromGeoJSONPoint(point) {
  if (!point || point.type !== 'Point' || !Array.isArray(point.coordinates) || point.coordinates.length < 2) {
    throw new TypeError('Expected a GeoJSON Point with coordinates [longitude, latitude]');
  }
  const [lon, lat] = point.coordinates;
  const v = validateLatLng(lat, lon);
  if (!v.isValid) throw new RangeError(`Invalid GeoJSON Point: ${v.errors.join('; ')}`);
  return { latitude: v.latitude, longitude: v.longitude };
}

/** { latitude, longitude } -> Leaflet [lat, lng] */
export function toLeafletLatLng(latitude, longitude) {
  const v = validateLatLng(latitude, longitude);
  if (!v.isValid) throw new RangeError(`Invalid coordinates: ${v.errors.join('; ')}`);
  return [v.latitude, v.longitude];
}

/** GeoJSON [lon, lat] ring -> Leaflet [[lat, lon], ...] */
export function geoJSONRingToLeaflet(ring) {
  return (ring || []).map(([lon, lat]) => [lat, lon]);
}

/** Great-circle distance in metres (haversine). */
export function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Configurable accuracy classes (reported device estimate, not a guarantee). */
export const ACCURACY_CLASSES = Object.freeze({
  HIGH_MAX: 20,
  GOOD_MAX: 50,
  LIMITED_MAX: 100
});

export function classifyAccuracy(accuracyMeters, thresholds = ACCURACY_CLASSES) {
  const acc = toNumber(accuracyMeters);
  if (Number.isNaN(acc) || acc < 0) return 'UNKNOWN';
  if (acc <= thresholds.HIGH_MAX) return 'HIGH';
  if (acc <= thresholds.GOOD_MAX) return 'GOOD';
  if (acc <= thresholds.LIMITED_MAX) return 'LIMITED';
  return 'LOW';
}

/**
 * Validate a device GPS reading (fresh, finite, realistic accuracy).
 * @returns {{ isValid, errors, warnings, ageMs, accuracyClass, latitude, longitude }}
 */
export function validateDeviceReading(reading, { maxAgeMs = 120000, now = Date.now() } = {}) {
  const errors = [];
  const warnings = [];
  const v = validateLatLng(reading?.latitude, reading?.longitude);
  if (!v.isValid) errors.push(...v.errors);

  const accuracy = toNumber(reading?.accuracyMeters ?? reading?.accuracy);
  if (Number.isNaN(accuracy) || accuracy <= 0) warnings.push('Reported accuracy missing or invalid');

  const ts = toNumber(reading?.timestamp);
  let ageMs = null;
  if (Number.isNaN(ts)) {
    warnings.push('Reading timestamp missing');
  } else {
    ageMs = now - ts;
    if (ageMs > maxAgeMs) errors.push(`Reading is stale (${Math.round(ageMs / 1000)}s old)`);
    if (ageMs < -60000) warnings.push('Reading timestamp is in the future (device clock skew)');
  }

  if (v.isValid) {
    if (detectProbableSwap(v.latitude, v.longitude)) {
      errors.push('Latitude and longitude appear to be swapped');
    } else if (!isWithinTanzaniaBBox(v.latitude, v.longitude)) {
      warnings.push('Coordinates are outside Tanzania; they are reported as-is');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    ageMs,
    accuracyMeters: Number.isNaN(accuracy) ? null : accuracy,
    accuracyClass: classifyAccuracy(accuracy),
    latitude: v.latitude,
    longitude: v.longitude
  };
}
