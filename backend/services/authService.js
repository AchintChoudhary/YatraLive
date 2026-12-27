import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import env from '../config/env.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { AppError } from '../utils/apiResponse.js';

const BCRYPT_ROUNDS = 10;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseDurationToMs(durationStr) {
  const match = /^(\d+)([smhd])$/.exec(durationStr);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2];
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * multipliers[unit];
}

function signAccessToken(user, sessionId) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      sid: sessionId.toString(),
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN },
  );
}

function signRefreshToken(user, sessionId) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      sid: sessionId.toString(),
      jti: crypto.randomUUID(),
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN },
  );
}

async function createSessionAndTokens(user, meta = {}) {
  const expiresAt = new Date(Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN));
  const session = new Session({
    userId: user._id,
    refreshTokenHash: 'pending',
    expiresAt,
    userAgent: meta.userAgent || '',
    ipAddress: meta.ipAddress || '',
  });

  const refreshToken = signRefreshToken(user, session._id);
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();

  const accessToken = signAccessToken(user, session._id);
  return { accessToken, refreshToken, session };
}

export async function registerUser({ fullName, mobileNumber, password, role }, meta = {}) {
  const existing = await User.findOne({ mobileNumber, role });
  if (existing) {
    throw new AppError(
      `An account with this mobile number already exists for ${role.toLowerCase()}s`,
      409,
      'DUPLICATE_ACCOUNT',
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    fullName,
    mobileNumber,
    passwordHash,
    role,
  });

  const { accessToken, refreshToken } = await createSessionAndTokens(user, meta);

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  };
}

export async function loginUser({ mobileNumber, password, role }, meta = {}) {
  const user = await User.findOne({ mobileNumber, role }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid mobile number or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.passwordHash) {
    throw new AppError(
      'This account uses Google sign-in. Please continue with Google.',
      400,
      'GOOGLE_AUTH_ONLY',
    );
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid mobile number or password', 401, 'INVALID_CREDENTIALS');
  }

  const { accessToken, refreshToken } = await createSessionAndTokens(user, meta);

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  };
}

export async function googleAuthUser({ idToken, role }, meta = {}) {
  if (env.NODE_ENV !== 'test' && !env.GOOGLE_CLIENT_ID) {
    throw new AppError('Google OAuth is not configured on the server', 503, 'GOOGLE_AUTH_NOT_CONFIGURED');
  }

  let payload;
  try {
    const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google token', 401, 'INVALID_GOOGLE_TOKEN');
  }

  if (!payload || payload.email_verified !== true || !payload.sub || !payload.email) {
    throw new AppError('Google account email must be verified', 401, 'GOOGLE_EMAIL_NOT_VERIFIED');
  }

  const googleId = String(payload.sub).trim();
  const email = String(payload.email).trim().toLowerCase();
  const fullName = payload.name && String(payload.name).trim().length >= 2
    ? String(payload.name).trim().slice(0, 100)
    : email.split('@')[0].slice(0, 100);
  const avatar = payload.picture ? String(payload.picture) : '';

  let user = await User.findOne({ googleId, role });
  if (!user) {
    user = await User.findOne({ email, role });
    if (user) {
      user.googleId = googleId;
      if (!user.avatar && avatar) {
        user.avatar = avatar;
      }
      await user.save();
    }
  }

  if (!user) {
    user = await User.create({
      fullName,
      email,
      googleId,
      authProvider: 'GOOGLE',
      avatar,
      role,
    });
  }

  const { accessToken, refreshToken } = await createSessionAndTokens(user, meta);

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken,
  };
}

export async function refreshSession(rawRefreshToken, meta = {}) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is required', 401, 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const session = await Session.findById(decoded.sid);

  if (!session) {
    throw new AppError('Session not found', 401, 'SESSION_NOT_FOUND');
  }

  if (session.revokedAt) {
    await Session.updateMany(
      { userId: session.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError('Session was revoked. Please login again.', 401, 'SESSION_REVOKED');
  }

  if (session.expiresAt <= new Date() || session.refreshTokenHash !== tokenHash) {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError('Refresh token expired or invalid', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findById(session.userId);
  if (!user) {
    throw new AppError('User account not found', 401, 'UNAUTHORIZED');
  }

  session.revokedAt = new Date();
  await session.save();

  const { accessToken, refreshToken: newRefreshToken } = await createSessionAndTokens(user, meta);

  return {
    user: user.toSafeObject(),
    accessToken,
    refreshToken: newRefreshToken,
  };
}

export async function logoutSession(rawRefreshToken, currentSessionId = null) {
  if (rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    await Session.updateOne(
      { refreshTokenHash: tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
  if (currentSessionId) {
    await Session.updateOne(
      { _id: currentSessionId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
  }
}

export async function updateUserProfile(userId, { fullName }) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { fullName } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return user.toSafeObject();
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  if (!user.passwordHash) {
    throw new AppError(
      'Password cannot be changed for Google sign-in accounts',
      400,
      'GOOGLE_AUTH_ONLY',
    );
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
