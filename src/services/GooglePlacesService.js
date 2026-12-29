import { env } from '../config/environment.js';
import { calculateHaversineDistance } from '../utils/distanceCalculator.js';
import { logger } from '../utils/logger.js';

export class GooglePlacesService {
  /**
   * Search nearby institutions and points of interest using Google Places API (New)
   *
   * @param {number} latitude
   * @param {number} longitude
   * @param {number} [radiusMeters=1000] - Search radius
   * @returns {Promise<{
   *   success: boolean,
   *   places: Array<{
   *     placeId: string,
   *     name: string,
   *     formattedAddress: string,
   *     types: string[],
   *     primaryType: string,
   *     latitude: number,
   *     longitude: number,
   *     distanceMeters: number
   *   }>,
   *   source: string,
   *   reason?: string
   * }>}
   */
  static async searchNearby(latitude, longitude, radiusMeters = 1000) {
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lon)) {
      throw new Error('Valid numeric coordinates required');
    }

    const apiKey = env.GOOGLE_MAPS_SERVER_API_KEY;

    if (!apiKey) {
      logger.debug('[GooglePlacesService] No GOOGLE_MAPS_SERVER_API_KEY configured. Google Places search bypassed.');
      return {
        success: false,
        places: [],
        source: 'NONE',
        reason: 'API_KEY_NOT_CONFIGURED'
      };
    }

    try {
      const url = 'https://places.googleapis.com/v1/places:searchNearby';

      const payload = {
        includedTypes: [
          'university',
          'college',
          'school',
          'hospital',
          'police',
          'fire_station',
          'shopping_center',
          'city_hall',
          'local_government_office',
          'transit_station',
          'point_of_interest'
        ],
        maxResultCount: 8,
        locationRestriction: {
          circle: {
            center: { latitude: lat, longitude: lon },
            radius: Math.min(Math.max(radiusMeters, 100), 5000)
          }
        }
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.primaryType'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        logger.warn(`[GooglePlacesService] HTTP ${response.status} from Places API (New)`);
        return {
          success: false,
          places: [],
          source: 'GOOGLE_PLACES',
          reason: `HTTP_${response.status}`
        };
      }

      const data = await response.json();
      const rawPlaces = data.places || [];

      const parsedPlaces = rawPlaces
        .map((p) => {
          const pLat = p.location?.latitude;
          const pLon = p.location?.longitude;
          const dist = (pLat && pLon)
            ? calculateHaversineDistance(lat, lon, pLat, pLon).directDistanceMeters
            : 999999;

          return {
            placeId: p.id,
            name: p.displayName?.text || 'Point of Interest',
            formattedAddress: p.formattedAddress || '',
            types: p.types || [],
            primaryType: p.primaryType || '',
            latitude: pLat,
            longitude: pLon,
            distanceMeters: Math.round(dist)
          };
        })
        .sort((a, b) => a.distanceMeters - b.distanceMeters);

      return {
        success: true,
        places: parsedPlaces,
        source: 'GOOGLE_PLACES'
      };
    } catch (err) {
      logger.warn(`[GooglePlacesService] Places search failed: ${err.message}`);
      return {
        success: false,
        places: [],
        source: 'GOOGLE_PLACES',
        reason: err.message
      };
    }
  }
}
