import { ApiResponse } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/environment.js';

/**
 * Handle 404 Route Not Found
 */
export function notFoundHandler(req, res, next) {
  return ApiResponse.error(res, 404, `Endpoint ${req.method} ${req.originalUrl} not found`);
}

/**
 * Central Error Handling Middleware
 */
export function globalErrorHandler(err, req, res, next) {
  logger.error(`[Unhandled Error] ${err.message}`, err.stack);

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((el) => ({
      field: el.path,
      message: el.message
    }));
    return ApiResponse.error(res, 400, 'Database validation error', errors);
  }

  // Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const value = err.keyValue[field];
    return ApiResponse.error(res, 409, `Duplicate value entered for ${field}: "${value}". Must be unique.`);
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    return ApiResponse.error(res, 400, `Invalid ${err.path}: ${err.value}`);
  }

  // Default server error
  const statusCode = err.statusCode || 500;
  const message = err.isOperational ? err.message : 'Internal Server Error';

  const errors = env.NODE_ENV === 'development' ? [{ message: err.message, stack: err.stack }] : [];

  return ApiResponse.error(res, statusCode, message, errors);
}
