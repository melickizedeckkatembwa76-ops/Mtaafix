import mongoose from 'mongoose';
import { GeolocationService } from '../services/GeolocationService.js';
import { NearbyServiceCenterService } from '../services/NearbyServiceCenterService.js';
import { LocationResolutionService } from '../services/LocationResolutionService.js';
import { PlaceSearchService } from '../services/PlaceSearchService.js';
import { PythonGeoMLClient } from '../services/PythonGeoMLClient.js';
import { RoutingService } from '../services/RoutingService.js';
import { Landmark, buildSearchKeys } from '../models/Landmark.js';
import { LocationSearchFeedback } from '../models/LocationSearchFeedback.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { toGeoJSONPoint, validateLatLng, haversineMeters } from '../utils/coordinates.js';
import { normalizePlaceText } from '../utils/placeMatcherFallback.js';
import { env } from '../config/environment.js';

/**
 * GET /api/v1/geo/search?q=&lat=&lon=&limit=&category=&region=
 * Intelligent place discovery & ranking combining MongoDB landmarks, Photon geocoder,
 * and Python ML ranking (TF-IDF char n-grams + RapidFuzz + context).
 */
export async function searchPlaces(req, res, next) {
  try {
    const q = String(req.query.q || '').trim();
    if (q.length < 2) {
      return ApiResponse.error(res, 400, 'Query parameter "q" must be at least 2 characters long');
    }

    const lat = req.query.lat !== undefined ? parseFloat(req.query.lat) : null;
    const lon = req.query.lon !== undefined ? parseFloat(req.query.lon) : null;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 25);
    const category = req.query.category || null;
    const region = req.query.region || null;
    const includePhoton = req.query.includePhoton !== 'false';

    const controller = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    const data = await PlaceSearchService.searchPlaces({
      q,
      lat: Number.isFinite(lat) ? lat : null,
      lon: Number.isFinite(lon) ? lon : null,
      limit,
      category,
      region,
      includePhoton,
      signal: controller.signal
    });

    return ApiResponse.success(
      res,
      200,
      data.candidates.length > 0
        ? `Found ${data.candidates.length} candidate(s) for "${q}"`
        : data.emptyResultMessage || 'No matching places found',
      data
    );
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/geo/resolve
 * High-precision location resolution combining GPS accuracy, reverse geocoding,
 * Python/Shapely spatial containment, and Turf.js verified landmark boundary checks.
 */
export async function resolveLocation(req, res, next) {
  try {
    const { latitude, longitude, accuracyMeters, timestamp } = req.body;
    const resolved = await LocationResolutionService.resolveLocation({
      latitude,
      longitude,
      accuracyMeters,
      timestamp
    });

    return ApiResponse.success(res, 200, 'Location resolved successfully', resolved);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/geo/current-location
 * Strict device-GPS resolution endpoint: validates freshness & coordinate swap,
 * resolves administrative hierarchy, verified landmark containment, and nearby facilities.
 */
export async function resolveCurrentLocation(req, res, next) {
  try {
    const { latitude, longitude, accuracyMeters = null, timestamp = Date.now(), maxAgeMs = 120000 } = req.body;
    const resolved = await LocationResolutionService.resolveLocation({
      latitude,
      longitude,
      accuracyMeters,
      timestamp,
      enforceFreshness: true,
      maxAgeMs
    });

    return ApiResponse.success(res, 200, 'Current device location validated and resolved', resolved);
  } catch (error) {
    if (error.statusCode === 400) {
      return ApiResponse.error(res, 400, error.message);
    }
    next(error);
  }
}

/**
 * POST /api/v1/geo/search-feedback
 * Captures user search selections and admin landmark verifications/corrections
 * in the `locationSearchFeedback` collection for offline ML evaluation and training.
 */
export async function submitSearchFeedback(req, res, next) {
  try {
    const {
      query,
      selectedLandmarkId = null,
      selectedExternalId = null,
      selectedCandidate,
      rejectedCandidates = [],
      searchContext = {},
      feedbackType = 'USER_SELECTION',
      verifiedCorrection
    } = req.body;

    if (feedbackType !== 'USER_SELECTION' && req.user?.role !== 'ADMIN') {
      return ApiResponse.error(res, 403, 'Administrative privileges required for verification feedback');
    }

    const selLat = selectedCandidate.latitude;
    const selLon = selectedCandidate.longitude;
    const selLocation =
      selLat !== undefined && selLon !== undefined && validateLatLng(selLat, selLon).isValid
        ? toGeoJSONPoint(selLat, selLon)
        : undefined;

    const feedbackDoc = await LocationSearchFeedback.create({
      query,
      normalizedQuery: normalizePlaceText(query),
      selectedLandmarkId: selectedLandmarkId || null,
      selectedExternalId: selectedExternalId || null,
      selectedCandidate: {
        ...selectedCandidate,
        location: selLocation
      },
      rejectedCandidates,
      searchContext,
      feedbackType,
      verifiedCorrection: verifiedCorrection
        ? {
          canonicalName: verifiedCorrection.canonicalName,
          approvedAliases: verifiedCorrection.approvedAliases || [],
          location:
            verifiedCorrection.latitude !== undefined && verifiedCorrection.longitude !== undefined
              ? toGeoJSONPoint(verifiedCorrection.latitude, verifiedCorrection.longitude)
              : undefined,
          source: verifiedCorrection.source
        }
        : undefined
    });

    // If admin verified/corrected an existing landmark, apply update with audit history
    let updatedLandmark = null;
    if (feedbackType !== 'USER_SELECTION' && req.user?.role === 'ADMIN' && selectedLandmarkId) {
      const lm = await Landmark.findById(selectedLandmarkId);
      if (lm) {
        const previousLocation = lm.location;
        if (verifiedCorrection?.canonicalName) lm.officialName = verifiedCorrection.canonicalName;
        if (Array.isArray(verifiedCorrection?.approvedAliases) && verifiedCorrection.approvedAliases.length > 0) {
          lm.aliases = Array.from(new Set([...(lm.aliases || []), ...verifiedCorrection.approvedAliases]));
        }
        if (verifiedCorrection?.latitude !== undefined && verifiedCorrection?.longitude !== undefined) {
          const pt = toGeoJSONPoint(verifiedCorrection.latitude, verifiedCorrection.longitude);
          lm.location = pt;
          lm.center = pt;
        }
        lm.verificationStatus = 'VERIFIED';
        lm.isVerified = true;
        lm.verificationHistory.push({
          action: feedbackType === 'ADMIN_CORRECTION' ? 'CORRECTED' : feedbackType === 'ADMIN_ALIAS_ADDITION' ? 'ALIAS_ADDED' : 'VERIFIED',
          by: req.user._id,
          source: verifiedCorrection?.source || 'Admin verification',
          previousLocation
        });
        await lm.save();
        updatedLandmark = lm;
      }
    }

    return ApiResponse.success(res, 201, 'Search feedback recorded', {
      feedbackId: feedbackDoc._id,
      feedbackType: feedbackDoc.feedbackType,
      updatedLandmarkId: updatedLandmark?._id || null
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/geo/nearby-landmarks?latitude=&longitude=&radiusMeters=&category=&limit=
 * Uses MongoDB 2dsphere index ($nearSphere) + polygon containment to find nearby landmarks
 * and public-service facilities with metric distances.
 */
export async function getNearbyLandmarks(req, res, next) {
  try {
    const lat = parseFloat(req.query.latitude);
    const lon = parseFloat(req.query.longitude);
    const v = validateLatLng(lat, lon);
    if (!v.isValid) {
      return ApiResponse.error(res, 400, `Invalid coordinates: ${v.errors.join('; ')}`);
    }

    const radiusMeters = Math.min(Math.max(parseInt(req.query.radiusMeters, 10) || 2500, 100), 50000);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);
    const category = req.query.category || null;

    const filter = {
      isActive: true,
      verificationStatus: { $ne: 'REJECTED' },
      location: {
        $nearSphere: {
          $geometry: toGeoJSONPoint(v.latitude, v.longitude),
          $maxDistance: radiusMeters
        }
      }
    };
    if (category) filter.category = category;

    const docs = await Landmark.find(filter).limit(limit).lean();
    const spatial = await PythonGeoMLClient.calculateLocationMatches({
      latitude: v.latitude,
      longitude: v.longitude,
      landmarks: docs,
      proximityRadiusMeters: radiusMeters
    });

    const landmarks = (spatial?.candidates || docs.map((d) => {
      const pt = Landmark.pointOf(d);
      const dist = pt ? Math.round(haversineMeters(v.latitude, v.longitude, pt.latitude, pt.longitude)) : null;
      return {
        id: String(d._id),
        name: d.name,
        officialName: d.officialName || d.name,
        category: d.category,
        region: d.region,
        district: d.district,
        ward: d.ward,
        distanceMeters: dist,
        isInside: false,
        hasVerifiedBoundary: Boolean(d.boundaryVerified && d.isVerified),
        isVerified: Boolean(d.isVerified),
        source: d.source || d.dataSource,
        latitude: pt?.latitude ?? null,
        longitude: pt?.longitude ?? null
      };
    })).slice(0, limit);

    return ApiResponse.success(res, 200, `Found ${landmarks.length} nearby landmark(s)`, {
      count: landmarks.length,
      radiusMeters,
      nearestLandmark: spatial?.nearestLandmark || null,
      landmarks
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Retrieve landmarks (verified by default or all active)
 */
export async function getLandmarks(req, res, next) {
  try {
    const { region, category, verifiedOnly } = req.query;
    const query = { isActive: true, verificationStatus: { $ne: 'REJECTED' } };
    if (region) query.region = region;
    if (category) query.category = category;
    if (verifiedOnly === 'true') query.isVerified = true;

    const landmarks = await Landmark.find(query).lean();
    return ApiResponse.success(res, 200, `Retrieved ${landmarks.length} landmarks`, {
      landmarks
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/geo/landmarks (Admin only)
 * Add or verify a geographic landmark with verified coordinates and optional Polygon/MultiPolygon boundary.
 */
export async function createOrVerifyLandmark(req, res, next) {
  try {
    const {
      name,
      officialName,
      aliases = [],
      category,
      description,
      region,
      district,
      ward,
      address,
      latitude,
      longitude,
      boundary = null,
      externalId = null,
      verificationSource,
      verificationStatus
    } = req.body;

    if (boundary) {
      const val = await PythonGeoMLClient.validateBoundary({ latitude, longitude, landmark: { boundary } });
      if (val && !val.isValid) {
        return ApiResponse.error(res, 400, `Invalid boundary geometry: ${val.errors.join('; ')}`);
      }
    }

    const pt = toGeoJSONPoint(latitude, longitude);
    const isVerified = ['VERIFIED', 'OFFICIAL'].includes(verificationStatus);

    const payload = {
      name,
      officialName: officialName || name,
      aliases: Array.from(new Set(aliases)),
      category,
      description,
      region,
      district: district || null,
      ward: ward || null,
      address: address || null,
      location: pt,
      center: pt,
      boundary: boundary || undefined,
      boundaryVerified: Boolean(boundary && isVerified),
      externalId: externalId || null,
      source: 'ADMIN_SURVEY',
      verificationStatus,
      isVerified,
      isActive: true
    };
    payload.searchKeys = buildSearchKeys(payload);

    let doc;
    if (externalId) {
      doc = await Landmark.findOne({ externalId });
    }
    if (!doc) {
      doc = new Landmark(payload);
    } else {
      Object.assign(doc, payload);
    }
    doc.verificationHistory.push({
      action: 'VERIFIED',
      by: req.user?._id || null,
      source: verificationSource
    });
    await doc.save();

    return ApiResponse.success(res, 201, 'Landmark saved and verification recorded', { landmark: doc });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/geo/diagnostics (Admin only)
 * System-wide location intelligence health: Python FastAPI ML, MongoDB 2dsphere indexes,
 * landmark verification counts, and geocoder configuration.
 */
export async function getLocationDiagnostics(req, res, next) {
  try {
    const [pythonHealth, totalLandmarks, verifiedLandmarks, polygonLandmarks, feedbackCount, indexes] = await Promise.all([
      PythonGeoMLClient.checkHealth(),
      Landmark.countDocuments({ isActive: true }),
      Landmark.countDocuments({ isActive: true, isVerified: true }),
      Landmark.countDocuments({ isActive: true, 'boundary.coordinates': { $exists: true } }),
      LocationSearchFeedback.countDocuments({}),
      Landmark.collection.indexes().catch(() => [])
    ]);

    const dbReady = mongoose.connection.readyState === 1;
    const has2dSphereLocation = indexes.some((i) => i.key?.location === '2dsphere');
    const has2dSphereBoundary = indexes.some((i) => i.key?.boundary === '2dsphere');

    return ApiResponse.success(res, 200, 'Location intelligence diagnostics retrieved', {
      pythonService: pythonHealth,
      mongodb: {
        connected: dbReady,
        landmarksTotal: totalLandmarks,
        landmarksVerified: verifiedLandmarks,
        landmarksWithBoundary: polygonLandmarks,
        feedbackRecordsCount: feedbackCount,
        has2dSphereLocationIndex: has2dSphereLocation,
        has2dSphereBoundaryIndex: has2dSphereBoundary,
        geospatialQueryHealth: dbReady && has2dSphereLocation ? 'HEALTHY' : 'DEGRADED'
      },
      providers: {
        forwardSearchProvider: 'PHOTON_OSM',
        photonBaseUrl: env.PHOTON_BASE_URL,
        photonBbox: env.PHOTON_BBOX || null,
        reverseGeocoder: env.GOOGLE_MAPS_SERVER_API_KEY ? 'GOOGLE_GEOCODING+NOMINATIM' : 'NOMINATIM',
        nominatimBaseUrl: env.NOMINATIM_BASE_URL,
        reverseGeocodeEnabled: env.REVERSE_GEOCODE_ENABLED
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/geo/train-ranker (Admin only)
 * Triggers offline training & held-out evaluation from `locationSearchFeedback`.
 */
export async function trainPlaceRanker(req, res, next) {
  try {
    const docs = await LocationSearchFeedback.find({}).sort({ createdAt: -1 }).limit(2000).lean();
    const examples = [];
    for (const d of docs) {
      if (!d.query || !d.selectedCandidate) continue;
      const bias = d.searchContext?.biasLocation || null;
      examples.push({
        query: d.query,
        candidate: {
          ...d.selectedCandidate,
          latitude: d.selectedCandidate.location?.coordinates?.[1],
          longitude: d.selectedCandidate.location?.coordinates?.[0]
        },
        label: 1,
        deviceLocation: bias
      });
      for (const rej of d.rejectedCandidates || []) {
        examples.push({
          query: d.query,
          candidate: rej,
          label: 0,
          deviceLocation: bias
        });
      }
    }

    const result = await PythonGeoMLClient.trainPlaceRanker({
      examples,
      minExamples: req.body?.minExamples || 20,
      saveArtifact: req.body?.saveArtifact !== false
    });

    return ApiResponse.success(res, 200, 'Place ranker training pipeline completed', result);
  } catch (error) {
    next(error);
  }
}

/**
 * Reverse geocode coordinates to location hierarchy
 */
export async function reverseGeocode(req, res, next) {
  try {
    const { latitude, longitude } = req.body;
    const locationInfo = await GeolocationService.reverseGeocode(latitude, longitude);

    return ApiResponse.success(res, 200, 'Reverse geocode completed', locationInfo);
  } catch (error) {
    next(error);
  }
}

/**
 * Search nearby service centers based on user GPS coordinates
 */
export async function getNearbyServices(req, res, next) {
  try {
    const { latitude, longitude, departmentId, centerType, maxDistanceMeters, limit } = req.body;

    const centers = await NearbyServiceCenterService.findNearbyCenters(
      parseFloat(longitude),
      parseFloat(latitude),
      {
        departmentIds: departmentId ? [departmentId] : null,
        centerType: centerType || null,
        maxDistanceMeters: maxDistanceMeters || 50000,
        limit: limit || 5,
        withRouting: true
      }
    );

    return ApiResponse.success(res, 200, `Found ${centers.length} nearby verified service center(s)`, {
      count: centers.length,
      serviceCenters: centers
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Find the single nearest service center
 */
export async function getNearestServiceCenter(req, res, next) {
  try {
    const latitude = parseFloat(req.query.latitude);
    const longitude = parseFloat(req.query.longitude);
    const departmentId = req.query.departmentId || null;
    const centerType = req.query.centerType || null;

    if (isNaN(latitude) || isNaN(longitude)) {
      return ApiResponse.error(res, 400, 'Latitude and longitude query parameters are required numeric values');
    }

    const centers = await NearbyServiceCenterService.findNearbyCenters(
      longitude,
      latitude,
      {
        departmentIds: departmentId ? [departmentId] : null,
        centerType: centerType || null,
        limit: 1,
        withRouting: true
      }
    );

    if (centers.length === 0) {
      return ApiResponse.success(res, 200, 'No verified service center found within radius', {
        nearest: null
      });
    }

    return ApiResponse.success(res, 200, 'Nearest verified service center found', {
      nearest: centers[0]
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/geo/route
 * Single-source-of-truth real road routing endpoint (OSRM / OpenRouteService).
 * Rejects swapped/invalid coordinates with HTTP 400.
 * Never fabricates road distances or ETAs when routing is unavailable.
 */
export async function computeRoute(req, res, next) {
  try {
    const { source, destination, provider } = req.body;
    const route = await RoutingService.computeRoute(
      { source, destination },
      provider ? { provider } : {}
    );

    const message = route.isApproximate
      ? 'Routing service unavailable; returning approximate reference only'
      : `Route computed via ${route.provider}`;

    return ApiResponse.success(res, 200, message, route);
  } catch (error) {
    if (error.statusCode === 400) {
      return ApiResponse.error(res, 400, error.message);
    }
    next(error);
  }
}
