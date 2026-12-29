import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { User } from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';

/**
 * Authenticate incoming request via Bearer JWT token
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.error(res, 401, 'Authentication token missing or invalid');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET);

    const user = await User.findById(decoded.id).select('+passwordHash');
    if (!user || !user.isActive) {
      return ApiResponse.error(res, 401, 'User account not found or deactivated');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return ApiResponse.error(res, 401, 'Authentication token has expired. Please log in again.');
    }
    return ApiResponse.error(res, 401, 'Invalid authentication token');
  }
}

/**
 * Require administrator role
 */
export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return ApiResponse.error(res, 403, 'Access denied. Administrative privileges required.');
  }
  next();
}
