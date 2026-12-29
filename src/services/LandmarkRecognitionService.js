import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';
import { Landmark } from '../models/Landmark.js';
import { GooglePlacesService } from './GooglePlacesService.js';
import { PythonGeoMLClient } from './PythonGeoMLClient.js';
import { haversineMeters, validateLatLng } from '../utils/coordinates.js';
import { logger } from '../utils/logger.js';

const ADMIN_CATEGORIES = new Set(['WARD', 'NEIGHBORHOOD', 'DISTRICT', 'REGION', 'ADMIN_BOUNDARY', 'CITY_TOWN']);

export class LandmarkRecognitionService {
  /**
   * Recognize if coordinates fall inside a verified boundary polygon or near a known landmark.
   * Prefers the Python GeoPandas/Shapely/PyProj microservice with Turf.js fallback.
   */
  static async resolveLandmark(latitude, longitude, options = {}) {
    const startTime = Date.now();
    const v = validateLatLng(latitude, longitude);
    if (!v.isValid) {
      throw new Error(v.errors.join('; '));
    }

    const lat = v.latitude;
    const lon = v.longitude;
    const proximityRadius = options.proximityRadiusMeters || 1500;

    let dbLandmarks = [];
    try {
      dbLandmarks = await Landmark.find({
        isActive: true,
        verificationStatus: { $ne: 'REJECTED' }
      }).lean();
    } catch (err) {
      logger.warn(`[LandmarkRecognitionService] Error fetching landmarks: ${err.message}`);
    }

    // 1. Try Python geospatial microservice first (Shapely / PyProj UTM Zone 37S)
    let pyResult = null;
    if (dbLandmarks.length > 0 && options.usePython !== false) {
      pyResult = await PythonGeoMLClient.calculateLocationMatches({
        latitude: lat,
        longitude: lon,
        landmarks: dbLandmarks,
        proximityRadiusMeters: proximityRadius
      });
    }

    // 2. Fallback to Turf.js when Python is unavailable
    let spatialResult = pyResult;
    let spatialEngine = pyResult ? 'PYTHON_SHAPELY_PYPROJ' : 'TURF_JS_FALLBACK';
    if (!spatialResult) {
      spatialResult = this._turfEvaluate(lat, lon, dbLandmarks, proximityRadius);
    }

    // 3. Optional Google Places enrichment (only if API key configured; never overrides verified INSIDE)
    let googlePlaces = [];
    try {
      const placesResult = await GooglePlacesService.searchNearby(lat, lon, proximityRadius);
      if (placesResult.success && Array.isArray(placesResult.places)) {
        googlePlaces = placesResult.places;
      }
    } catch (placesErr) {
      logger.warn(`[LandmarkRecognitionService] Places search error: ${placesErr.message}`);
    }

    const combinedCandidates = [...(spatialResult.candidates || [])];
    for (const gp of googlePlaces) {
      combinedCandidates.push({
        id: gp.placeId,
        name: gp.name,
        officialName: gp.name,
        category: gp.primaryType || 'POINT_OF_INTEREST',
        distanceMeters: gp.distanceMeters,
        isInside: false,
        hasVerifiedBoundary: false,
        isVerified: false,
        source: 'GOOGLE_PLACES'
      });
    }

    let nearestLandmark = spatialResult.nearestLandmark || null;
    if (!nearestLandmark && googlePlaces.length > 0 && googlePlaces[0].distanceMeters <= proximityRadius) {
      const gp = googlePlaces[0];
      nearestLandmark = {
        landmarkId: gp.placeId,
        name: `Near ${gp.name}`,
        rawName: gp.name,
        officialName: gp.name,
        category: gp.primaryType || 'POINT_OF_INTEREST',
        distanceMeters: gp.distanceMeters,
        locationStatus: 'NEAR',
        displayLabel: `NEAR ${String(gp.name).toUpperCase()}`,
        verifiedBoundary: false,
        isApproximateArea: true,
        source: 'GOOGLE_PLACES'
      };
    }

    return {
      nearestLandmark,
      nearbyPlaces: googlePlaces.slice(0, 5),
      candidates: combinedCandidates,
      insidePolygon: Boolean(spatialResult.insidePolygon),
      insideAdminAreas: spatialResult.insideAdminAreas || [],
      inferredAdministrative: spatialResult.inferredAdministrative || { region: null, district: null, ward: null },
      diagnostics: {
        boundaryCheckCount: dbLandmarks.length,
        placesFoundCount: googlePlaces.length,
        spatialEngine,
        engineDetails: pyResult?.engine || null,
        evaluationTimeMs: Date.now() - startTime
      }
    };
  }

  static _turfEvaluate(lat, lon, dbLandmarks, proximityRadius) {
    const turfPt = point([lon, lat]); // GeoJSON order: [longitude, latitude]
    const evaluated = [];
    const insideInstitutions = [];
    const insideAdminAreas = [];

    for (const lm of dbLandmarks) {
      const pt = Landmark.pointOf(lm);
      const centerDist = pt ? Math.round(haversineMeters(lat, lon, pt.latitude, pt.longitude)) : 999999;
      const hasBoundary = Boolean(lm.boundary?.coordinates);
      const isVerified = Boolean(lm.isVerified || ['VERIFIED', 'OFFICIAL'].includes(lm.verificationStatus));
      const boundaryVerified = Boolean(hasBoundary && isVerified && lm.boundaryVerified !== false);

      let rawInside = false;
      if (hasBoundary) {
        try {
          rawInside = booleanPointInPolygon(turfPt, lm.boundary);
        } catch (err) {
          logger.warn(`[LandmarkRecognitionService] Turf check error for ${lm.name}: ${err.message}`);
        }
      }

      const verifiedInside = Boolean(rawInside && boundaryVerified);
      const cat = lm.category || 'OTHER';
      const isAdminArea = ADMIN_CATEGORIES.has(cat);

      const entry = {
        id: String(lm._id),
        name: lm.name,
        officialName: lm.officialName || lm.name,
        category: cat,
        region: lm.region || null,
        district: lm.district || null,
        ward: lm.ward || null,
        distanceMeters: verifiedInside ? 0 : centerDist,
        centerDistanceMeters: centerDist,
        isInside: verifiedInside,
        hasBoundary,
        hasVerifiedBoundary: boundaryVerified,
        isVerified,
        verificationStatus: lm.verificationStatus || (isVerified ? 'VERIFIED' : 'UNVERIFIED'),
        source: lm.source || lm.dataSource || 'OPENSTREETMAP',
        isApproximateCenterOnly: Boolean(isAdminArea && !hasBoundary),
        latitude: pt?.latitude ?? null,
        longitude: pt?.longitude ?? null
      };
      evaluated.push(entry);

      if (verifiedInside) {
        if (isAdminArea) insideAdminAreas.push(entry);
        else insideInstitutions.push(entry);
      }
    }

    insideInstitutions.sort((a, b) => a.centerDistanceMeters - b.centerDistanceMeters);
    const institutions = evaluated
      .filter((c) => !ADMIN_CATEGORIES.has(c.category))
      .sort((a, b) => (a.isInside ? 0 : 1) - (b.isInside ? 0 : 1) || a.distanceMeters - b.distanceMeters);

    let nearestLandmark = null;
    if (insideInstitutions.length > 0) {
      const top = insideInstitutions[0];
      const upper = String(top.officialName || top.name).toUpperCase();
      nearestLandmark = {
        landmarkId: top.id,
        name: top.name,
        officialName: top.officialName,
        category: top.category,
        distanceMeters: 0,
        centerDistanceMeters: top.centerDistanceMeters,
        locationStatus: 'INSIDE',
        displayLabel: `INSIDE ${upper}`,
        verifiedBoundary: true,
        isApproximateArea: false,
        source: top.source
      };
    } else if (institutions.length > 0 && institutions[0].distanceMeters <= proximityRadius) {
      const best = institutions[0];
      const upper = String(best.officialName || best.name).toUpperCase();
      nearestLandmark = {
        landmarkId: best.id,
        name: `Near ${best.name}`,
        rawName: best.name,
        officialName: best.officialName,
        category: best.category,
        distanceMeters: best.distanceMeters,
        centerDistanceMeters: best.centerDistanceMeters,
        locationStatus: 'NEAR',
        displayLabel: `NEAR ${upper}`,
        verifiedBoundary: best.hasVerifiedBoundary,
        isApproximateArea: !best.hasVerifiedBoundary,
        source: best.source
      };
    }

    const inferredAdministrative = { region: null, district: null, ward: null };
    for (const area of insideAdminAreas) {
      if (area.region && !inferredAdministrative.region) inferredAdministrative.region = area.region;
      if (area.district && !inferredAdministrative.district) inferredAdministrative.district = area.district;
      if (area.ward && !inferredAdministrative.ward) inferredAdministrative.ward = area.ward;
    }
    if (!inferredAdministrative.region && insideInstitutions.length > 0) {
      inferredAdministrative.region = insideInstitutions[0].region || null;
      inferredAdministrative.district = insideInstitutions[0].district || null;
      inferredAdministrative.ward = insideInstitutions[0].ward || null;
    }

    return {
      nearestLandmark,
      insidePolygon: insideInstitutions.length > 0,
      insideAdminAreas,
      inferredAdministrative,
      candidates: evaluated.sort((a, b) => a.distanceMeters - b.distanceMeters)
    };
  }
}
