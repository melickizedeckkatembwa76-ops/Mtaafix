import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';

export class GoogleGeocodingService {
  /**
   * Reverse geocode coordinates using Google Geocoding API with Tanzania context
   *
   * @param {number} latitude
   * @param {number} longitude
   * @returns {Promise<{
   *   success: boolean,
   *   country: string|null,
   *   region: string|null,
   *   district: string|null,
   *   ward: string|null,
   *   formattedAddress: string|null,
   *   placeId: string|null,
   *   source: string,
   *   raw: Object|null
   * }>}
   */
  static async reverseGeocode(latitude, longitude) {
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lon)) {
      throw new Error('Valid numeric latitude and longitude are required');
    }

    const apiKey = env.GOOGLE_MAPS_SERVER_API_KEY;

    if (!apiKey) {
      logger.debug('[GoogleGeocodingService] No GOOGLE_MAPS_SERVER_API_KEY set. Google Geocoding bypassed.');
      return {
        success: false,
        reason: 'API_KEY_NOT_CONFIGURED',
        source: 'NONE'
      };
    }

    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${apiKey}&language=sw&region=tz`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const resp = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!resp.ok) {
        logger.warn(`[GoogleGeocodingService] HTTP ${resp.status} from Google Geocoding API`);
        return {
          success: false,
          reason: `HTTP_${resp.status}`,
          source: 'GOOGLE_GEOCODING'
        };
      }

      const data = await resp.json();

      if (data.status !== 'OK' || !Array.isArray(data.results) || data.results.length === 0) {
        logger.warn(`[GoogleGeocodingService] Google returned status: ${data.status}`);
        return {
          success: false,
          reason: data.status,
          source: 'GOOGLE_GEOCODING'
        };
      }

      // Find the most appropriate result: prioritize street_address / rooftop / sublocality over broad country
      const primaryResult = data.results[0];

      let country = null;
      let region = null;
      let district = null;
      let ward = null;
      let formattedAddress = primaryResult.formatted_address || null;
      const placeId = primaryResult.place_id || null;

      // Extract components across results to build an accurate Tanzania hierarchy
      for (const res of data.results) {
        for (const comp of res.address_components || []) {
          const types = comp.types || [];

          if (!country && types.includes('country')) {
            country = comp.long_name;
          }
          // In Tanzania, administrative_area_level_1 is the Region (e.g. Dar es Salaam, Morogoro, Dodoma)
          if (!region && types.includes('administrative_area_level_1')) {
            region = comp.long_name;
          }
          // administrative_area_level_2 is the District (e.g. Ubungo, Ilala, Kinondoni)
          if (!district && types.includes('administrative_area_level_2')) {
            district = comp.long_name;
          }
          // administrative_area_level_3 or sublocality_level_1 / neighborhood is the Ward / Locality
          if (!ward && (types.includes('administrative_area_level_3') || types.includes('sublocality_level_1') || types.includes('neighborhood'))) {
            ward = comp.long_name;
          }
        }
      }

      return {
        success: true,
        country: country || 'Tanzania',
        region: region || null,
        district: district || null,
        ward: ward || null,
        formattedAddress,
        placeId,
        source: 'GOOGLE_GEOCODING',
        raw: primaryResult
      };
    } catch (err) {
      logger.warn(`[GoogleGeocodingService] Geocoding request failed: ${err.message}`);
      return {
        success: false,
        reason: err.message,
        source: 'GOOGLE_GEOCODING'
      };
    }
  }
}
