import { GeolocationService } from './GeolocationService.js';
import { LandmarkRecognitionService } from './LandmarkRecognitionService.js';
import { classifyAccuracy, validateDeviceReading, isWithinTanzaniaBBox, validateLatLng } from '../utils/coordinates.js';
import { logger } from '../utils/logger.js';

export class LocationResolutionService {
  /**
   * Classify GPS accuracy radius into quality thresholds.
   * Accepts configurable thresholds; retains 'GOOD' (21-50m), 'LIMITED' (51-100m), 'LOW' (>100m),
   * and maps legacy 'ACCEPTABLE' compatibility cleanly via helper.
   */
  static classifyAccuracy(accuracyMeters) {
    return classifyAccuracy(accuracyMeters);
  }

  /**
   * Resolve coordinates into unified Location Intelligence.
   * Never forces non-Tanzania coordinates into Tanzania and never confuses NEAR with INSIDE.
   */
  static async resolveLocation(params) {
    const {
      latitude,
      longitude,
      accuracyMeters = null,
      timestamp = Date.now(),
      enforceFreshness = false,
      maxAgeMs = 120000
    } = params;

    const coordCheck = validateLatLng(latitude, longitude);
    if (!coordCheck.isValid) {
      throw new Error(coordCheck.errors.join('; '));
    }

    const readingValidation = validateDeviceReading(
      { latitude: coordCheck.latitude, longitude: coordCheck.longitude, accuracyMeters, timestamp },
      { maxAgeMs }
    );
    if (enforceFreshness && !readingValidation.isValid) {
      const err = new Error(`Invalid or stale GPS reading: ${readingValidation.errors.join('; ')}`);
      err.statusCode = 400;
      throw err;
    }

    const lat = coordCheck.latitude;
    const lon = coordCheck.longitude;
    const accuracyClass = classifyAccuracy(accuracyMeters);
    const withinTanzania = isWithinTanzaniaBBox(lat, lon);

    const [geoResult, landmarkResult] = await Promise.all([
      GeolocationService.reverseGeocode(lat, lon).catch((err) => {
        logger.warn(`[LocationResolutionService] Reverse geocode error: ${err.message}`);
        return {
          country: withinTanzania ? 'Tanzania' : null,
          region: null,
          district: null,
          ward: null,
          formattedAddress: null,
          geocoderSource: 'ERROR',
          isGeocoded: false
        };
      }),
      LandmarkRecognitionService.resolveLandmark(lat, lon).catch((err) => {
        logger.warn(`[LocationResolutionService] Landmark recognition error: ${err.message}`);
        return {
          nearestLandmark: null,
          nearbyPlaces: [],
          candidates: [],
          insidePolygon: false,
          insideAdminAreas: [],
          inferredAdministrative: { region: null, district: null, ward: null },
          diagnostics: {}
        };
      })
    ]);

    // Enrich missing administrative fields from containing verified MongoDB boundaries (e.g. Mabibo Ward)
    const inferred = landmarkResult.inferredAdministrative || {};
    const region = geoResult.region || inferred.region || null;
    const district = geoResult.district || inferred.district || null;
    const ward = geoResult.ward || inferred.ward || null;
    const country = geoResult.country || (withinTanzania ? 'Tanzania' : null);

    let displayTitle = '';
    if (landmarkResult.nearestLandmark) {
      displayTitle = landmarkResult.nearestLandmark.displayLabel || landmarkResult.nearestLandmark.name;
    } else if (ward && district) {
      displayTitle = `${ward}, ${district}${region ? `, ${region}` : ''}`;
    } else if (district) {
      displayTitle = `${district}${region ? `, ${region}` : ''}`;
    } else if (region) {
      displayTitle = region;
    } else {
      displayTitle = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    }

    const isLowAccuracy = accuracyMeters !== null && accuracyMeters > 50;
    const approxAdmin = !landmarkResult.insidePolygon && landmarkResult.insideAdminAreas?.length > 0
      ? landmarkResult.insideAdminAreas[0]
      : null;

    return {
      coordinates: {
        latitude: lat,
        longitude: lon
      },
      geoJson: {
        type: 'Point',
        coordinates: [lon, lat]
      },
      accuracyMeters: accuracyMeters !== null && accuracyMeters !== undefined ? Math.round(accuracyMeters) : null,
      accuracyClass,
      // Keep backward-compatible property name while exposing canonical accuracyClass
      accuracyStatus: accuracyClass === 'GOOD' ? 'ACCEPTABLE' : accuracyClass,
      lowAccuracyWarning: isLowAccuracy
        ? `Reported GPS accuracy is ±${Math.round(accuracyMeters)}m (${accuracyClass}). Verify pin position manually if needed.`
        : null,
      displayTitle,
      administrativeLocation: {
        country,
        region,
        district,
        ward,
        formattedAddress: geoResult.formattedAddress || null,
        isApproximateAreaOnly: Boolean(approxAdmin?.isApproximateCenterOnly)
      },
      nearestLandmark: landmarkResult.nearestLandmark,
      insideAdminAreas: landmarkResult.insideAdminAreas || [],
      nearbyPlaces: landmarkResult.nearbyPlaces || [],
      candidates: landmarkResult.candidates || [],
      validation: {
        isValid: readingValidation.isValid,
        errors: readingValidation.errors,
        warnings: readingValidation.warnings,
        withinTanzania,
        ageMs: readingValidation.ageMs
      },
      source: {
        positioning: 'DEVICE_GEOLOCATION',
        geocoder: geoResult.geocoderSource || 'NOMINATIM',
        places: landmarkResult.nearestLandmark?.verifiedBoundary ? 'MONGODB_VERIFIED' : (landmarkResult.nearestLandmark?.source || 'OPENSTREETMAP')
      },
      diagnostics: {
        ...landmarkResult.diagnostics,
        readingAgeMs: timestamp ? Date.now() - timestamp : null,
        geocoded: Boolean(geoResult.isGeocoded || inferred.region)
      }
    };
  }
}
