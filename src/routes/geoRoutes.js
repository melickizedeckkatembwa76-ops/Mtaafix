import { Router } from 'express';
import jwt from 'jsonwebtoken';
import {
  searchPlaces,
  reverseGeocode,
  getNearbyServices,
  getNearestServiceCenter,
  resolveLocation,
  resolveCurrentLocation,
  submitSearchFeedback,
  getNearbyLandmarks,
  getLandmarks,
  createOrVerifyLandmark,
  getLocationDiagnostics,
  trainPlaceRanker,
  computeRoute
} from '../controllers/geoController.js';
import { validate } from '../middleware/validationMiddleware.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { User } from '../models/User.js';
import { env } from '../config/environment.js';
import {
  reverseGeoSchema,
  nearbyServicesSchema,
  resolveLocationSchema,
  currentLocationSchema,
  searchFeedbackSchema,
  createLandmarkSchema,
  computeRouteSchema
} from '../validators/geoValidators.js';

const router = Router();

// Optional JWT attachment (allows citizens/guests to log USER_SELECTION feedback, while admin-only feedback checks req.user)
async function attachOptionalUser(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const decoded = jwt.verify(authHeader.split(' ')[1], env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('_id role isActive');
      if (user && user.isActive) req.user = user;
    }
  } catch {
    // ignore invalid/expired token on optional-auth endpoint
  }
  next();
}

// Place Discovery & Machine Learning Ranking (Photon + MongoDB + Python ML)
router.get('/search', searchPlaces);

// Advanced Location Intelligence & Device GPS Endpoints
router.post('/resolve', validate(resolveLocationSchema), resolveLocation);
router.post('/current-location', validate(currentLocationSchema), resolveCurrentLocation);
router.post('/search-feedback', attachOptionalUser, validate(searchFeedbackSchema), submitSearchFeedback);
router.get('/nearby-landmarks', getNearbyLandmarks);

// Landmarks & Administrative Management
router.get('/landmarks', getLandmarks);
router.post('/landmarks', authenticate, requireAdmin, validate(createLandmarkSchema), createOrVerifyLandmark);

// Protected Diagnostics & Offline ML Training (Admin only)
router.get('/diagnostics', authenticate, requireAdmin, getLocationDiagnostics);
router.post('/train-ranker', authenticate, requireAdmin, trainPlaceRanker);

// Reverse Geocoding, Real Road Routing & Service Center Proximity
router.post('/route', validate(computeRouteSchema), computeRoute);
router.post('/reverse', validate(reverseGeoSchema), reverseGeocode);
router.post('/nearby-services', validate(nearbyServicesSchema), getNearbyServices);
router.get('/service-centers/nearest', getNearestServiceCenter);

export default router;
