import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../utils/apiResponse.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token missing', 401, 'UNAUTHORIZED'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    } catch (err) {
      const code = err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
      return next(new AppError('Invalid or expired access token', 401, code));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError('User account not found', 401, 'UNAUTHORIZED'));
    }

    req.user = user;
    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      sessionId: decoded.sid || null,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuthenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      req.user = null;
      req.auth = null;
      return next();
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      req.user = null;
      req.auth = null;
      return next();
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    const user = await User.findById(decoded.sub);
    if (!user) {
      req.user = null;
      req.auth = null;
      return next();
    }

    req.user = user;
    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      sessionId: decoded.sid || null,
    };
    return next();
  } catch {
    req.user = null;
    req.auth = null;
    return next();
  }
}
