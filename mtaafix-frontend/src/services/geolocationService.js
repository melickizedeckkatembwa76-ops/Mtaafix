import api from './api';

export const geolocationService = {
  // Intelligent Place Discovery & ML Ranking (Photon + MongoDB + Python ML)
  async searchPlaces({ q, lat = null, lon = null, limit = 10, category = null, region = null }, { signal } = {}) {
    const params = { q, limit };
    if (lat !== null && lat !== undefined && lon !== null && lon !== undefined) {
      params.lat = lat;
      params.lon = lon;
    }
    if (category) params.category = category;
    if (region) params.region = region;
    return api.get('/geo/search', { params, signal });
  },

  // Strict Device GPS resolution (validates freshness, coordinate order, boundary containment)
  async resolveCurrentLocation(params) {
    return api.post('/geo/current-location', params);
  },

  // General coordinate resolution (used for map pin clicks, diagnostics, or target inspection)
  async resolveLocation(params) {
    return api.post('/geo/resolve', params);
  },

  // Capture user selection or admin landmark verification/correction for continuous learning
  async submitSearchFeedback(payload) {
    return api.post('/geo/search-feedback', payload);
  },

  // Nearby landmarks & public-service facilities via MongoDB 2dsphere
  async getNearbyLandmarks({ latitude, longitude, radiusMeters = 2500, category = null, limit = 15 }) {
    const params = { latitude, longitude, radiusMeters, limit };
    if (category) params.category = category;
    return api.get('/geo/nearby-landmarks', { params });
  },

  // Reverse geocode coordinates to Tanzania region/district/ward
  async reverseGeocode(latitude, longitude) {
    return api.post('/geo/reverse', { latitude, longitude });
  },

  // Get nearby verified service centers
  async getNearbyServices(params) {
    return api.post('/geo/nearby-services', params);
  },

  // Get landmarks (with optional filters)
  async getLandmarks(params = {}) {
    const query = typeof params === 'string' ? { region: params } : params;
    return api.get('/geo/landmarks', { params: query });
  },

  // Admin: Add or verify a geographic landmark
  async createOrVerifyLandmark(payload) {
    return api.post('/geo/landmarks', payload);
  },

  // Admin: Location intelligence system health & diagnostics
  async getDiagnostics() {
    return api.get('/geo/diagnostics');
  },

  // Admin: Trigger offline ML ranker evaluation/training
  async trainPlaceRanker(payload = {}) {
    return api.post('/geo/train-ranker', payload);
  },

  // Single-source-of-truth real road routing (OSRM / OpenRouteService)
  async computeRoute({ source, destination, provider } = {}) {
    const payload = { source, destination };
    if (provider) payload.provider = provider;
    return api.post('/geo/route', payload);
  }
};
