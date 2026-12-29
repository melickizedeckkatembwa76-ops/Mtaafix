import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'ADMIN_NAME',
  'ADMIN_EMAIL',
  'ADMIN_PASSWORD'
];

export function validateEnvironment() {
  const missing = [];
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      missing.push(envVar);
    }
  }

  if (missing.length > 0) {
    throw new Error(`[Configuration Error] Missing required environment variables: ${missing.join(', ')}`);
  }
}

export const env = {
  PORT: parseInt(process.env.PORT, 10) || 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mtaafix',
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  ADMIN_NAME: process.env.ADMIN_NAME,
  ADMIN_EMAIL: process.env.ADMIN_EMAIL,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  FRONTEND_URL: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map(u => u.trim()) : ['http://localhost:3000', 'http://localhost:5173'],
  NOMINATIM_BASE_URL: process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org',
  NOMINATIM_USER_AGENT: process.env.NOMINATIM_USER_AGENT || 'MTAAFIX-Platform/1.0 (academic-community-safety@mtaafix.local)',
  OSRM_BASE_URL: (process.env.OSRM_BASE_URL || 'http://router.project-osrm.org').replace(/\/+$/, ''),
  // Routing provider: 'osrm' (default) or 'ors' (OpenRouteService)
  ROUTING_PROVIDER: (process.env.ROUTING_PROVIDER || 'osrm').toLowerCase(),
  ORS_BASE_URL: (process.env.ORS_BASE_URL || 'https://api.openrouteservice.org').replace(/\/+$/, ''),
  ORS_API_KEY: process.env.ORS_API_KEY || null,
  ROUTING_TIMEOUT_MS: parseInt(process.env.ROUTING_TIMEOUT_MS, 10) || 6000,
  GOOGLE_MAPS_SERVER_API_KEY: process.env.GOOGLE_MAPS_SERVER_API_KEY || process.env.GOOGLE_MAPS_API_KEY || null,
  GOOGLE_MAPS_BROWSER_API_KEY: process.env.GOOGLE_MAPS_BROWSER_API_KEY || null,
  // ---- Location Intelligence Engine ----
  // Primary forward search / autocomplete provider. Replace with a self-hosted Photon URL in production.
  PHOTON_BASE_URL: (process.env.PHOTON_BASE_URL || 'https://photon.komoot.io').replace(/\/+$/, ''),
  PHOTON_TIMEOUT_MS: parseInt(process.env.PHOTON_TIMEOUT_MS, 10) || 15000,
  // Minimum spacing between outbound Photon requests (public instance fair-use).
  PHOTON_MIN_INTERVAL_MS: parseInt(process.env.PHOTON_MIN_INTERVAL_MS, 10) || 350,
  PHOTON_CACHE_TTL_MS: parseInt(process.env.PHOTON_CACHE_TTL_MS, 10) || 6 * 60 * 60 * 1000,
  // Optional bbox restriction "minLon,minLat,maxLon,maxLat" (empty = worldwide; location bias still applied)
  PHOTON_BBOX: process.env.PHOTON_BBOX ?? '29.3,-11.8,40.6,-0.95',
  // Nominatim: reverse geocoding ONLY (never autocomplete). Public server: max 1 req/s.
  NOMINATIM_MIN_INTERVAL_MS: parseInt(process.env.NOMINATIM_MIN_INTERVAL_MS, 10) || 1100,
  REVERSE_GEOCODE_ENABLED: (process.env.REVERSE_GEOCODE_ENABLED ?? 'true') !== 'false',
  // Internal Python FastAPI geospatial/ML microservice (localhost only)
  GEO_ML_SERVICE_URL: (process.env.GEO_ML_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/+$/, ''),
  GEO_ML_SERVICE_TOKEN: process.env.GEO_ML_SERVICE_TOKEN || '',
  GEO_ML_TIMEOUT_MS: parseInt(process.env.GEO_ML_TIMEOUT_MS, 10) || 4000,
  MAX_IMAGE_SIZE: parseInt(process.env.MAX_IMAGE_SIZE, 10) || 5 * 1024 * 1024,
  MAX_VIDEO_SIZE: parseInt(process.env.MAX_VIDEO_SIZE, 10) || 50 * 1024 * 1024,
  UPLOAD_DIRECTORY: process.env.UPLOAD_DIRECTORY || 'uploads'
};
