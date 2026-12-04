import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import axios from 'axios';
import env from '../config/env.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import { AppError } from '../utils/apiResponse.js';

const BCRYPT_ROUNDS = 10;
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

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
    mobileVerified: false,
    verificationStatus: 'UNVERIFIED',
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
    // Possible refresh token reuse — revoke all active sessions for this user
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

  // Rotate refresh token: revoke old session and create a fresh one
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
    { new: true, runValidators: true },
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

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  // Revoke all existing sessions so other devices must re-authenticate
  await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

function ensureOtpEnabled() {
  if (!env.OTP_ENABLED) {
    throw new AppError(
      'OTP verification is disabled on this server (OTP_ENABLED=false)',
      400,
      'OTP_DISABLED',
    );
  }
  if (!env.SMS_PROVIDER_URL || !env.SMS_PROVIDER_API_KEY) {
    throw new AppError(
      'SMS provider is not configured for OTP delivery',
      503,
      'SMS_PROVIDER_UNCONFIGURED',
    );
  }
}

export async function sendOtp({ mobileNumber, role }) {
  ensureOtpEnabled();

  const user = await User.findOne({ mobileNumber, role }).select('+otpLastSentAt');
  if (!user) {
    throw new AppError('Account not found for this mobile number and role', 404, 'USER_NOT_FOUND');
  }

  if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw new AppError('Please wait before requesting another OTP', 429, 'OTP_COOLDOWN');
  }

  const otpCode = String(crypto.randomInt(100000, 999999));
  user.otpCodeHash = hashToken(otpCode);
  user.otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date();
  await user.save();

  await axios.post(
    env.SMS_PROVIDER_URL,
    {
      to: mobileNumber,
      message: `Your verification code is ${otpCode}. Valid for 5 minutes.`,
    },
    {
      headers: { Authorization: `Bearer ${env.SMS_PROVIDER_API_KEY}` },
      timeout: 8000,
    },
  );

  return { sent: true, expiresInSeconds: OTP_EXPIRY_MS / 1000 };
}

export async function verifyOtp({ mobileNumber, role, otp }) {
  ensureOtpEnabled();

  const user = await User.findOne({ mobileNumber, role }).select('+otpCodeHash +otpExpiresAt +otpAttempts');
  if (!user || !user.otpCodeHash || !user.otpExpiresAt) {
    throw new AppError('No active OTP found. Please request a new code.', 400, 'OTP_NOT_FOUND');
  }

  if (user.otpExpiresAt <= new Date()) {
    throw new AppError('OTP has expired. Please request a new code.', 400, 'OTP_EXPIRED');
  }

  if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
    throw new AppError('Maximum OTP attempts exceeded. Request a new code.', 429, 'OTP_ATTEMPTS_EXCEEDED');
  }

  if (user.otpCodeHash !== hashToken(otp)) {
    user.otpAttempts += 1;
    await user.save();
    throw new AppError('Invalid OTP code', 400, 'INVALID_OTP');
  }

  user.mobileVerified = true;
  user.verificationStatus = 'MOBILE_VERIFIED';
  user.otpCodeHash = null;
  user.otpExpiresAt = null;
  user.otpAttempts = 0;
  await user.save();

  return user.toSafeObject();
}

export async function resetPasswordWithOtp({ mobileNumber, role, otp, newPassword }) {
  ensureOtpEnabled();
  await verifyOtp({ mobileNumber, role, otp });

  const user = await User.findOne({ mobileNumber, role }).select('+passwordHash');
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();

  await Session.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
