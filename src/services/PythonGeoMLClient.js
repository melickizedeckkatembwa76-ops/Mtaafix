import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';
import { fallbackRankCandidates } from '../utils/placeMatcherFallback.js';

export class PythonGeoMLClient {
  static _headers() {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    };
    if (env.GEO_ML_SERVICE_TOKEN) {
      headers['X-Internal-Token'] = env.GEO_ML_SERVICE_TOKEN;
    }
    return headers;
  }

  static async _request(method, path, body = null, timeoutMs = env.GEO_ML_TIMEOUT_MS) {
    const url = `${env.GEO_ML_SERVICE_URL}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method,
        headers: this._headers(),
        body: body !== null ? JSON.stringify(body) : undefined,
        signal: controller.signal
      });
      if (!resp.ok) {
        const text = await resp.text().catch(() => '');
        throw new Error(`HTTP_${resp.status}: ${text.slice(0, 200)}`);
      }
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }

  static async checkHealth() {
    try {
      const data = await this._request('GET', '/health', null, 2500);
      return { reachable: true, ...data };
    } catch (err) {
      return {
        reachable: false,
        status: 'DOWN',
        url: env.GEO_ML_SERVICE_URL,
        error: err.message
      };
    }
  }

  static async rankCandidates({ query, candidates, deviceLocation = null, adminContext = null }) {
    try {
      const data = await this._request('POST', '/rank-place-candidates', {
        query,
        candidates,
        deviceLocation,
        adminContext,
        deduplicate: true
      });
      return { ...data, mlEngineStatus: 'PYTHON_FASTAPI' };
    } catch (err) {
      logger.warn(`[PythonGeoMLClient] rank-place-candidates fallback (${err.message})`);
      const fb = fallbackRankCandidates({ query, candidates, deviceLocation });
      return { ...fb, mlEngineStatus: 'NODE_FALLBACK', fallbackReason: err.message };
    }
  }

  static async validateBoundary({ latitude = null, longitude = null, landmark }) {
    try {
      return await this._request('POST', '/validate-landmark-boundary', {
        latitude,
        longitude,
        landmark
      });
    } catch (err) {
      logger.warn(`[PythonGeoMLClient] validate-landmark-boundary unavailable: ${err.message}`);
      return null;
    }
  }

  static async calculateLocationMatches({ latitude, longitude, accuracyMeters = null, landmarks = [], proximityRadiusMeters = 1500 }) {
    try {
      const data = await this._request('POST', '/calculate-location-matches', {
        latitude,
        longitude,
        accuracyMeters,
        landmarks,
        proximityRadiusMeters
      });
      return { ...data, spatialEngineStatus: 'PYTHON_FASTAPI' };
    } catch (err) {
      logger.warn(`[PythonGeoMLClient] calculate-location-matches fallback: ${err.message}`);
      return null;
    }
  }

  static async trainPlaceRanker({ examples, minExamples = 20, saveArtifact = true }) {
    return this._request(
      'POST',
      '/train-place-ranker',
      { examples, minExamples, saveArtifact },
      15000
    );
  }
}
