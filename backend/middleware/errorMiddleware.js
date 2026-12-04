import env from '../config/env.js';
import logger from '../utils/logger.js';
import { AppError, sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  // Mongoose duplicate key
  if (err && err.code === 11000) {
    const fields = err.keyPattern ? Object.keys(err.keyPattern).join(', ') : 'field';
    return sendError(res, {
      statusCode: 409,
      message: `Duplicate value for ${fields}`,
      code: 'DUPLICATE_RESOURCE',
    });
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return sendError(res, {
      statusCode: 400,
      message: messages[0] || 'Database validation failed',
      code: 'VALIDATION_ERROR',
    });
  }

  // Mongoose cast error (invalid ObjectId)
  if (err && err.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      message: 'Invalid resource identifier',
      code: 'INVALID_ID',
    });
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');

  return sendError(res, {
    statusCode: 500,
    message: env.NODE_ENV === 'production' ? 'An unexpected error occurred' : err.message || 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
