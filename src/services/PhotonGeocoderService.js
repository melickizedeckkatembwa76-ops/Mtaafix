import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';
import { validateLatLng } from '../utils/coordinates.js';
import { TtlCache, MinIntervalLimiter } from '../utils/requestControl.js';
import { deriveAdminHierarchy } from '../utils/tanzaniaAdmin.js';

const cache = new TtlCache({ ttlMs: env.PHOTON_CACHE_TTL_MS, maxEntries: 2000 });
const limiter = new MinIntervalLimiter(env.PHOTON_MIN_INTERVAL_MS);
const inFlight = new Map();

/** Map OSM key/value pairs onto MTAAFIX landmark categories. */
export function mapOsmCategory(osmKey, osmValue) {
  const v = (osmValue || '').toLowerCase();
  const k = (osmKey || '').toLowerCase();
  if (k === 'amenity' || k === 'building') {
    if (['university', 'college'].includes(v)) return 'COLLEGE_UNIVERSITY';
    if (['school', 'kindergarten'].includes(v)) return 'SCHOOL';
    if (['hospital', 'clinic', 'doctors', 'health_post'].includes(v)) return 'HOSPITAL';
    if (v === 'police') return 'POLICE_STATION';
    if (v === 'fire_station') return 'FIRE_STATION';
    if (['townhall', 'courthouse', 'public_building'].includes(v)) return 'GOVERNMENT';
    if (['drinking_water', 'water_point'].includes(v)) return 'WATER_SERVICE';
  }
  if (k === 'healthcare') return 'HOSPITAL';
  if (k === 'office' && ['government', 'administrative'].includes(v)) return 'GOVERNMENT';
  if (k === 'man_made' && ['water_works', 'water_tower', 'reservoir_covered', 'pumping_station'].includes(v)) return 'WATER_SERVICE';
  if (k === 'place') {
    if (['suburb', 'neighbourhood', 'quarter', 'village', 'hamlet', 'locality'].includes(v)) return 'NEIGHBORHOOD';
    if (v === 'ward') return 'WARD';
    if (['city', 'town', 'municipality'].includes(v)) return 'CITY_TOWN';
    if (['district', 'county'].includes(v)) return 'DISTRICT';
    if (['state', 'region', 'province'].includes(v)) return 'REGION';
  }
  if (k === 'boundary' && v === 'administrative') return 'ADMIN_BOUNDARY';
  if (k === 'highway') return 'STREET';
  if (k === 'public_transport' || (k === 'railway' && v === 'station')) return 'TRANSIT_STATION';
  if (k === 'shop') return 'SHOPPING';
  return 'OTHER';
}

/**
 * Photon "extent" is [minLon, maxLat, maxLon, minLat] (NW corner, SE corner).
 * Convert to a normalised bbox object.
 */
export function photonExtentToBBox(extent) {
  if (!Array.isArray(extent) || extent.length !== 4 || extent.some((n) => !Number.isFinite(n))) return null;
  const [lon1, lat1, lon2, lat2] = extent;
  return {
    minLon: Math.min(lon1, lon2),
    minLat: Math.min(lat1, lat2),
    maxLon: Math.max(lon1, lon2),
    maxLat: Math.max(lat1, lat2)
  };
}

/** Normalise one Photon GeoJSON feature into an MTAAFIX place candidate. Returns null if invalid. */
export function normalizePhotonFeature(feature) {
  const p = feature?.properties || {};
  const g = feature?.geometry;
  if (!g || g.type !== 'Point' || !Array.isArray(g.coordinates)) return null;
  const [lon, lat] = g.coordinates; // GeoJSON order: [longitude, latitude]
  const v = validateLatLng(lat, lon);
  if (!v.isValid || !p.name) return null;

  const admin = deriveAdminHierarchy({
    state: p.state,
    county: p.county,
    city: p.city,
    district: p.district,
    locality: p.locality,
    countryCode: p.countrycode
  });
  const osmTypeMap = { N: 'node', W: 'way', R: 'relation' };
  const osmType = osmTypeMap[p.osm_type] || p.osm_type || 'unknown';

  return {
    candidateId: `osm:${osmType}/${p.osm_id}`,
    externalId: `${osmType}/${p.osm_id}`,
    name: p.name,
    aliases: [],
    category: mapOsmCategory(p.osm_key, p.osm_value),
    osmKey: p.osm_key || null,
    osmValue: p.osm_value || null,
    street: p.street || null,
    country: p.country || null,
    countryCode: p.countrycode || null,
    region: admin.region,
    district: admin.district,
    ward: admin.ward,
    locality: admin.locality,
    rawAdmin: { state: p.state || null, county: p.county || null, city: p.city || null, district: p.district || null },
    location: { type: 'Point', coordinates: [v.longitude, v.latitude] },
    latitude: v.latitude,
    longitude: v.longitude,
    bbox: photonExtentToBBox(p.extent),
    boundary: null, // Photon returns points + extent only; polygons come from verified MongoDB records
    hasBoundary: false,
    source: 'PHOTON_OSM',
    verificationStatus: 'UNVERIFIED',
    isVerified: false,
    attribution: '© OpenStreetMap contributors (ODbL)'
  };
}

export class PhotonGeocoderService {
  static buildSearchUrl(query, { lat = null, lon = null, limit = 10, lang = null, bbox = env.PHOTON_BBOX } = {}) {
    const params = new URLSearchParams();
    params.set('q', query);
    params.set('limit', String(Math.min(Math.max(limit, 1), 25)));
    const bias = validateLatLng(lat, lon);
    if (lat !== null && lon !== null && bias.isValid) {
      params.set('lat', bias.latitude.toFixed(5));
      params.set('lon', bias.longitude.toFixed(5));
    }
    if (bbox) params.set('bbox', bbox);
    // Photon public API supports default, en, de, fr; Swahili names are returned as the default `name`.
    if (lang && ['en', 'de', 'fr'].includes(lang)) params.set('lang', lang);
    return `${env.PHOTON_BASE_URL}/api/?${params.toString()}`;
  }

  /**
   * Forward search / autocomplete against Photon.
   * Requests are cached, de-duplicated while in flight, spaced by a minimum interval and time-limited.
   * @returns {Promise<{ candidates: Array, fromCache: boolean, url: string, error: string|null, latencyMs: number }>}
   */
  static async search(query, options = {}) {
    const q = String(query || '').trim();
    const started = Date.now();
    if (q.length < 2) return { candidates: [], fromCache: false, url: null, error: null, latencyMs: 0 };

    // Round the bias point (≈1 km) so nearby users share cache entries.
    const biasKey = options.lat != null && options.lon != null
      ? `${Number(options.lat).toFixed(2)},${Number(options.lon).toFixed(2)}`
      : 'nobias';
    const key = `${q.toLowerCase()}|${biasKey}|${options.limit || 10}|${options.lang || ''}`;
    const cached = cache.get(key);
    if (cached) return { ...cached, fromCache: true, latencyMs: Date.now() - started };

    if (inFlight.has(key)) return inFlight.get(key);

    const url = this.buildSearchUrl(q, options);
    const promise = (async () => {
      try {
        await limiter.wait();
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), env.PHOTON_TIMEOUT_MS);
        const onAbort = () => controller.abort();
        options.signal?.addEventListener?.('abort', onAbort);
        let resp;
        try {
          resp = await fetch(url, {
            headers: { 'User-Agent': env.NOMINATIM_USER_AGENT, Accept: 'application/json' },
            signal: controller.signal
          });
        } finally {
          clearTimeout(timeout);
          options.signal?.removeEventListener?.('abort', onAbort);
        }
        if (!resp.ok) {
          return { candidates: [], fromCache: false, url, error: `PHOTON_HTTP_${resp.status}`, latencyMs: Date.now() - started };
        }
        const data = await resp.json();
        const candidates = (data?.features || []).map(normalizePhotonFeature).filter(Boolean);
        const result = { candidates, fromCache: false, url, error: null, latencyMs: Date.now() - started };
        cache.set(key, { candidates, url, error: null });
        return result;
      } catch (err) {
        const reason = err.name === 'AbortError' ? 'PHOTON_TIMEOUT_OR_CANCELLED' : `PHOTON_ERROR: ${err.message}`;
        logger.warn(`[PhotonGeocoderService] ${reason} for "${q}"`);
        return { candidates: [], fromCache: false, url, error: reason, latencyMs: Date.now() - started };
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, promise);
    return promise;
  }

  static clearCache() {
    cache.clear();
  }
}
