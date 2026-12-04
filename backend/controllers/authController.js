import env from '../config/env.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as authService from '../services/authService.js';

const REFRESH_COOKIE_NAME = 'rtpt_refresh_token';

function getCookieOptions() {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function getRequestMeta(req) {
  return {
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  };
}

export async function register(req, res, next) {
  try {
    const result = await authService.registerUser(req.body, getRequestMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account created successfully',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body, getRequestMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged in successfully',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await authService.refreshSession(rawRefreshToken, getRequestMeta(req));
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session refreshed',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await authService.logoutSession(rawRefreshToken, req.auth?.sessionId);
    res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out successfully',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profile retrieved',
    data: {
      user: req.user.toSafeObject(),
      otpEnabled: env.OTP_ENABLED,
    },
  });
}

export async function updateProfile(req, res, next) {
  try {
    const user = await authService.updateUserProfile(req.auth.userId, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profile updated successfully',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    await authService.changeUserPassword(req.auth.userId, req.body);
    res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password changed successfully. Please login again.',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}

export async function sendOtp(req, res, next) {
  try {
    const data = await authService.sendOtp(req.body);
    return sendSuccess(res, { statusCode: 200, message: 'OTP sent successfully', data });
  } catch (err) {
    return next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const user = await authService.verifyOtp(req.body);
    return sendSuccess(res, { statusCode: 200, message: 'Mobile number verified', data: { user } });
  } catch (err) {
    return next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const data = await authService.sendOtp(req.body);
    return sendSuccess(res, { statusCode: 200, message: 'Password reset OTP sent', data });
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetPasswordWithOtp(req.body);
    return sendSuccess(res, { statusCode: 200, message: 'Password reset successfully', data: {} });
  } catch (err) {
    return next(err);
  }
}
