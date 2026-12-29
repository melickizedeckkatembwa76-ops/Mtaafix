import { Landmark } from '../models/Landmark.js';
import { PhotonGeocoderService } from './PhotonGeocoderService.js';
import { PythonGeoMLClient } from './PythonGeoMLClient.js';
import { validateLatLng } from '../utils/coordinates.js';
import { normalizePlaceText } from '../utils/placeMatcherFallback.js';
import { logger } from '../utils/logger.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatPlaceLabel(candidate) {
  const parts = [candidate.name];
  if (candidate.ward && !String(candidate.name).toLowerCase().includes(String(candidate.ward).toLowerCase())) {
    parts.push(candidate.ward);
  }
  if (candidate.district && !String(parts.join(' ')).toLowerCase().includes(String(candidate.district).toLowerCase())) {
    parts.push(candidate.district);
  }
  if (candidate.region && !String(parts.join(' ')).toLowerCase().includes(String(candidate.region).toLowerCase())) {
    parts.push(candidate.region);
  }
  return parts.filter(Boolean).join(', ');
}

function landmarkDocToCandidate(doc) {
  const pt = Landmark.pointOf(doc);
  if (!pt) return null;
  return {
    candidateId: `landmark:${doc._id}`,
    landmarkId: String(doc._id),
    externalId: doc.externalId || null,
    name: doc.name,
    officialName: doc.officialName || doc.name,
    aliases: doc.aliases || [],
    category: doc.category || 'OTHER',
    description: doc.description || null,
    region: doc.region || null,
    district: doc.district || null,
    ward: doc.ward || null,
    address: doc.address || null,
    location: { type: 'Point', coordinates: [pt.longitude, pt.latitude] },
    latitude: pt.latitude,
    longitude: pt.longitude,
    boundary: doc.boundary || null,
    hasBoundary: Boolean(doc.boundary?.coordinates?.length),
    boundaryVerified: Boolean(doc.boundaryVerified && doc.isVerified),
    source: doc.source || doc.dataSource || 'MONGODB',
    verificationStatus: doc.verificationStatus || (doc.isVerified ? 'VERIFIED' : 'UNVERIFIED'),
    isVerified: Boolean(doc.isVerified),
    attribution: doc.attribution || '© OpenStreetMap contributors / MTAAFIX'
  };
}

export class PlaceSearchService {
  /**
   * Search MongoDB landmarks by normalized text/tokens, aliases, and optional filters.
   */
  static async searchMongoLandmarks(query, { category = null, region = null, limit = 15 } = {}) {
    const clean = normalizePlaceText(query);
    if (!clean) return [];
    const tokens = clean.split(' ').filter((t) => t.length >= 2);
    const fullRegex = new RegExp(escapeRegex(clean), 'i');

    const orClauses = [
      { searchKeys: clean },
      { searchKeys: { $regex: fullRegex } },
      { name: { $regex: fullRegex } },
      { officialName: { $regex: fullRegex } },
      { aliases: { $regex: fullRegex } },
      { ward: { $regex: fullRegex } }
    ];

    for (const tok of tokens) {
      const r = new RegExp(`\\b${escapeRegex(tok)}`, 'i');
      orClauses.push({ searchKeys: r }, { name: r }, { aliases: r }, { ward: r }, { district: r });
    }

    const filter = {
      isActive: true,
      verificationStatus: { $ne: 'REJECTED' },
      $or: orClauses
    };
    if (category) filter.category = category;
    if (region) filter.region = new RegExp(`^${escapeRegex(region)}$`, 'i');

    const docs = await Landmark.find(filter).limit(limit * 2).lean();
    return docs.map(landmarkDocToCandidate).filter(Boolean);
  }

  /**
   * Full hybrid place discovery pipeline:
   *  1. Query MongoDB landmarks + Photon geocoder in parallel (never fabricates coordinates)
   *  2. Deduplicate and rank candidates with Python ML Ranker (TF-IDF char n-grams + RapidFuzz + context)
   *  3. Surface ambiguity rather than auto-picking when multiple places compete
   */
  static async searchPlaces({
    q,
    lat = null,
    lon = null,
    limit = 10,
    category = null,
    region = null,
    includePhoton = true,
    signal = null
  }) {
    const query = String(q || '').trim();
    const startedAt = Date.now();
    if (query.length < 2) {
      return {
        query,
        normalizedQuery: normalizePlaceText(query),
        candidates: [],
        topCandidate: null,
        isAmbiguous: false,
        ambiguityReason: null,
        autoSelectAllowed: false,
        totalCandidates: 0,
        sources: { mongodbCount: 0, photonCount: 0, photonFromCache: false, photonError: null },
        mlDiagnostics: { modelMode: 'NONE', mlEngineStatus: 'SKIPPED_SHORT_QUERY' },
        emptyResultMessage: 'Please enter at least 2 characters to search.'
      };
    }

    const biasCheck = lat !== null && lon !== null ? validateLatLng(lat, lon) : { isValid: false };
    const deviceLocation = biasCheck.isValid
      ? { latitude: biasCheck.latitude, longitude: biasCheck.longitude }
      : null;

    const [mongoCandidates, photonRes] = await Promise.all([
      this.searchMongoLandmarks(query, { category, region, limit }).catch((err) => {
        logger.warn(`[PlaceSearchService] MongoDB landmark search error: ${err.message}`);
        return [];
      }),
      includePhoton
        ? PhotonGeocoderService.search(query, {
            lat: deviceLocation?.latitude ?? null,
            lon: deviceLocation?.longitude ?? null,
            limit: Math.min(limit, 12),
            signal
          })
        : Promise.resolve({ candidates: [], fromCache: false, url: null, error: 'SKIPPED', latencyMs: 0 })
    ]);

    const photonCandidates = (photonRes.candidates || []).filter((c) => {
      if (category && c.category !== category) return false;
      if (region && c.region && c.region.toLowerCase() !== region.toLowerCase()) return false;
      return true;
    });

    const combinedPool = [...mongoCandidates, ...photonCandidates];
    if (combinedPool.length === 0) {
      return {
        query,
        normalizedQuery: normalizePlaceText(query),
        candidates: [],
        topCandidate: null,
        isAmbiguous: false,
        ambiguityReason: null,
        autoSelectAllowed: false,
        totalCandidates: 0,
        sources: {
          mongodbCount: mongoCandidates.length,
          photonCount: photonCandidates.length,
          photonFromCache: Boolean(photonRes.fromCache),
          photonUrl: photonRes.url || null,
          photonError: photonRes.error || null,
          photonLatencyMs: photonRes.latencyMs || 0
        },
        mlDiagnostics: {
          modelMode: 'COLD_START_HYBRID',
          mlEngineStatus: 'NO_CANDIDATES',
          evaluationTimeMs: Date.now() - startedAt
        },
        emptyResultMessage:
          `No verified or OpenStreetMap place record matched "${query}". ` +
          'MTAAFIX never invents coordinates; an administrator can add and verify this landmark.'
      };
    }

    const ranked = await PythonGeoMLClient.rankCandidates({
      query,
      candidates: combinedPool,
      deviceLocation,
      adminContext: region ? { region } : null
    });

    const formattedCandidates = (ranked.candidates || []).slice(0, limit).map((c) => ({
      ...c,
      displayLabel: formatPlaceLabel(c),
      isApproximateArea: Boolean(
        ['WARD', 'NEIGHBORHOOD', 'DISTRICT', 'REGION', 'CITY_TOWN'].includes(c.category) && !c.hasBoundary
      )
    }));

    return {
      query,
      normalizedQuery: ranked.normalizedQuery || normalizePlaceText(query),
      candidates: formattedCandidates,
      topCandidate: formattedCandidates[0] || null,
      isAmbiguous: Boolean(ranked.isAmbiguous),
      ambiguityReason: ranked.ambiguityReason || null,
      autoSelectAllowed: Boolean(ranked.autoSelectAllowed),
      totalCandidates: formattedCandidates.length,
      sources: {
        mongodbCount: mongoCandidates.length,
        photonCount: photonCandidates.length,
        photonFromCache: Boolean(photonRes.fromCache),
        photonUrl: photonRes.url || null,
        photonError: photonRes.error || null,
        photonLatencyMs: photonRes.latencyMs || 0
      },
      mlDiagnostics: {
        modelMode: ranked.modelMode || 'COLD_START_HYBRID',
        modelVersion: ranked.modelVersion || null,
        mlEngineStatus: ranked.mlEngineStatus || 'PYTHON_FASTAPI',
        fallbackReason: ranked.fallbackReason || null,
        engines: ranked.engines || null,
        evaluationTimeMs: Date.now() - startedAt
      },
      emptyResultMessage: null
    };
  }
}
