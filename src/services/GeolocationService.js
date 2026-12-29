import { env } from '../config/environment.js';
import { GoogleGeocodingService } from './GoogleGeocodingService.js';
import { logger } from '../utils/logger.js';
import { validateLatLng, isWithinTanzaniaBBox, detectProbableSwap } from '../utils/coordinates.js';
import { deriveAdminHierarchy, normalizeDistrictName, canonicalRegion } from '../utils/tanzaniaAdmin.js';
import { TtlCache, MinIntervalLimiter } from '../utils/requestControl.js';

const geocodeCache = new TtlCache({ ttlMs: 60 * 60 * 1000, maxEntries: 1500 });
const nominatimLimiter = new MinIntervalLimiter(env.NOMINATIM_MIN_INTERVAL_MS);

export class GeolocationService {
  /**
   * Validate latitude and longitude values (including swap detection).
   */
  static validateCoordinates(latitude, longitude) {
    const res = validateLatLng(latitude, longitude);
    if (!res.isValid) {
      return { isValid: false, message: res.errors.join('; ') };
    }
    const swapped = detectProbableSwap(res.latitude, res.longitude);
    if (swapped) {
      return {
        isValid: false,
        probableSwap: true,
        message: 'Latitude and longitude appear to be swapped'
      };
    }
    return {
      isValid: true,
      latitude: res.latitude,
      longitude: res.longitude,
      withinTanzania: isWithinTanzaniaBBox(res.latitude, res.longitude)
    };
  }

  /**
   * Normalize Tanzanian Administrative Names (never maps multi-region Zones blindly to regions).
   */
  static normalizeTanzanianNames(region, district, ward) {
    const cleanRegion = canonicalRegion(region);
    const cleanDistrict = normalizeDistrictName(district);
    return {
      region: cleanRegion || null,
      district: cleanDistrict || null,
      ward: ward || null
    };
  }

  /**
   * Policy-compliant reverse geocode coordinates using Google Geocoding API (if key configured)
   * or OpenStreetMap Nominatim (never used for autocomplete, rate-limited >= 1.1s, cached).
   */
  static async reverseGeocode(latitude, longitude) {
    const validation = this.validateCoordinates(latitude, longitude);
    if (!validation.isValid) {
      throw new Error(validation.message);
    }

    const lat = validation.latitude;
    const lon = validation.longitude;
    const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;

    const cached = geocodeCache.get(cacheKey);
    if (cached) {
      logger.debug(`[GeolocationService] Cache hit for coordinates: ${cacheKey}`);
      return cached;
    }

    if (env.GOOGLE_MAPS_SERVER_API_KEY) {
      try {
        const googleResult = await GoogleGeocodingService.reverseGeocode(lat, lon);
        if (googleResult.success) {
          const normalized = this.normalizeTanzanianNames(
            googleResult.region,
            googleResult.district,
            googleResult.ward
          );
          const result = {
            country: googleResult.country || (validation.withinTanzania ? 'Tanzania' : null),
            region: normalized.region || googleResult.region || null,
            district: normalized.district || googleResult.district || null,
            ward: normalized.ward || googleResult.ward || null,
            suburb: normalized.ward || googleResult.ward || null,
            road: null,
            formattedAddress: googleResult.formattedAddress,
            isGeocoded: true,
            geocoderSource: 'GOOGLE_GEOCODING',
            placeId: googleResult.placeId,
            raw: googleResult.raw
          };
          geocodeCache.set(cacheKey, result);
          return result;
        }
      } catch (gErr) {
        logger.warn(`[GeolocationService] Google Geocoding failed, falling back to Nominatim: ${gErr.message}`);
      }
    }

    const defaultResult = {
      country: validation.withinTanzania ? 'Tanzania' : null,
      region: null,
      district: null,
      ward: null,
      suburb: null,
      road: null,
      formattedAddress: null,
      raw: null,
      geocoderSource: env.REVERSE_GEOCODE_ENABLED ? 'NOMINATIM' : 'DISABLED',
      isGeocoded: false
    };

    if (!env.REVERSE_GEOCODE_ENABLED) {
      return defaultResult;
    }

    try {
      await nominatimLimiter.wait();
      const url = `${env.NOMINATIM_BASE_URL}/reverse?format=jsonv2&lat=${lat}&lon=${lon}&addressdetails=1`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url, {
        headers: {
          'User-Agent': env.NOMINATIM_USER_AGENT,
          Accept: 'application/json'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        logger.warn(`[GeolocationService] Nominatim returned HTTP ${response.status}`);
        return defaultResult;
      }

      const data = await response.json();
      if (!data || !data.address) {
        return defaultResult;
      }

      const addr = data.address;
      const admin = deriveAdminHierarchy({
        iso3166lvl4: addr['ISO3166-2-lvl4'],
        region: addr.region,
        state: addr.state,
        city: addr.city || addr.town || addr.municipality,
        city_district: addr.city_district,
        county: addr.county,
        state_district: addr.state_district,
        suburb: addr.suburb,
        quarter: addr.quarter,
        neighbourhood: addr.neighbourhood || addr.village,
        ward: addr.ward
      });

      const result = {
        country: addr.country || (validation.withinTanzania ? 'Tanzania' : null),
        region: admin.region || (!validation.withinTanzania ? addr.state || addr.region || null : null),
        district: admin.district,
        ward: admin.ward || admin.locality,
        suburb: admin.ward || admin.locality,
        road: addr.road || addr.pedestrian || null,
        formattedAddress: data.display_name || null,
        raw: addr,
        geocoderSource: 'NOMINATIM',
        isGeocoded: true
      };

      geocodeCache.set(cacheKey, result);
      return result;
    } catch (error) {
      logger.warn(`[GeolocationService] Reverse geocode lookup failed: ${error.message}. Returning fallback.`);
      return defaultResult;
    }
  }
}
