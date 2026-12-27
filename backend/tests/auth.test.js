import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { OAuth2Client } from 'google-auth-library';
import app from '../app.js';
import User from '../models/User.js';
import { socketAuthMiddleware } from '../sockets/socketAuth.js';
import { setupTestDB, clearTestDB, teardownTestDB } from './setup.js';

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Authentication, Sessions & Role Authorization', () => {
  it('registers and logs in a driver directly without OTP and prevents duplicate mobile numbers', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ramesh Kumar',
      mobileNumber: '98765 43210',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.mobileNumber).toBe('+919876543210');
    expect(regRes.body.data.user.passwordHash).toBeUndefined();
    expect(regRes.body.data.accessToken).toBeTruthy();

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ramesh Duplicate',
      mobileNumber: '+919876543210',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_ACCOUNT');

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      mobileNumber: '9876543210',
      password: 'Password123',
      role: 'DRIVER',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
  });

  it('allows existing legacy unverified driver records in MongoDB to log in normally', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    await mongoose.connection.collection('users').insertOne({
      fullName: 'Legacy Driver',
      mobileNumber: '+919876500099',
      passwordHash,
      role: 'DRIVER',
      mobileVerified: false,
      verificationStatus: 'UNVERIFIED',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      mobileNumber: '9876500099',
      password: 'Password123',
      role: 'DRIVER',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();

    const busesRes = await request(app)
      .get('/api/v1/buses/my-buses')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(busesRes.status).toBe(200);
  });

  it('registers and logs in passengers without OTP, enforces role authorization and Socket.IO auth', async () => {
    const pReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Anita Sharma',
      mobileNumber: '9876500001',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'PASSENGER',
    });
    expect(pReg.status).toBe(201);
    expect(pReg.body.data.accessToken).toBeTruthy();

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      mobileNumber: '9876500001',
      password: 'WrongPassword1',
      role: 'PASSENGER',
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post('/api/v1/auth/login').send({
      mobileNumber: '9876500001',
      password: 'Password123',
      role: 'PASSENGER',
    });
    expect(goodLogin.status).toBe(200);
    const token = goodLogin.body.data.accessToken;

    const forbidden = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Test Bus', registrationNumber: 'MP09AB1234' });
    expect(forbidden.status).toBe(403);

    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    await new Promise((resolve) => {
      socketAuthMiddleware({ handshake: { auth: { token } } }, (err) => {
        expect(err).toBeUndefined();
        resolve();
      });
    });

    await new Promise((resolve) => {
      socketAuthMiddleware({ handshake: { auth: { token: 'invalid-token' } } }, (err) => {
        expect(err).toBeTruthy();
        resolve();
      });
    });
  });

  it('supports refresh token rotation and revokes session on logout', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/v1/auth/register').send({
      fullName: 'Vikram Singh',
      mobileNumber: '9876500002',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });
    expect(reg.status).toBe(201);

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.post('/api/v1/auth/refresh');
    expect(afterLogout.status).toBe(401);
  });

  it('registers and logs in Google OAuth users for both DRIVER and PASSENGER roles independently', async () => {
    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-12345',
        email: 'Suresh.Patel@example.com',
        email_verified: true,
        name: 'Suresh Patel',
        picture: 'https://example.com/avatar.png',
      }),
    });

    const driverRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'mock-google-id-token',
      role: 'DRIVER',
    });

    expect(driverRes.status).toBe(200);
    expect(driverRes.body.data.user.role).toBe('DRIVER');
    expect(driverRes.body.data.user.email).toBe('suresh.patel@example.com');
    expect(driverRes.body.data.user.authProvider).toBe('GOOGLE');
    expect(driverRes.body.data.user.avatar).toBe('https://example.com/avatar.png');
    expect(driverRes.body.data.accessToken).toBeTruthy();

    // Same Google user logging in again as DRIVER reuses the same account
    const driverLoginAgain = await request(app).post('/api/v1/auth/google').send({
      idToken: 'mock-google-id-token',
      role: 'DRIVER',
    });
    expect(driverLoginAgain.status).toBe(200);
    expect(driverLoginAgain.body.data.user.id).toBe(driverRes.body.data.user.id);

    // Same Google email registering as PASSENGER creates an independent PASSENGER account
    const passengerRes = await request(app).post('/api/v1/auth/google').send({
      idToken: 'mock-google-id-token',
      role: 'PASSENGER',
    });
    expect(passengerRes.status).toBe(200);
    expect(passengerRes.body.data.user.role).toBe('PASSENGER');
    expect(passengerRes.body.data.user.email).toBe('suresh.patel@example.com');
    expect(passengerRes.body.data.user.id).not.toBe(driverRes.body.data.user.id);

    const totalUsers = await User.countDocuments({ email: 'suresh.patel@example.com' });
    expect(totalUsers).toBe(2);
  });

  it('supports refresh token rotation and logout for Google OAuth users', async () => {
    vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({
      getPayload: () => ({
        sub: 'google-sub-99999',
        email: 'meera@example.com',
        email_verified: true,
        name: 'Meera Joshi',
        picture: '',
      }),
    });

    const agent = request.agent(app);
    const googleRes = await agent.post('/api/v1/auth/google').send({
      idToken: 'mock-google-token-refresh',
      role: 'PASSENGER',
    });
    expect(googleRes.status).toBe(200);
    expect(googleRes.body.data.accessToken).toBeTruthy();

    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    expect(refreshRes.body.data.user.email).toBe('meera@example.com');

    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.post('/api/v1/auth/refresh');
    expect(afterLogout.status).toBe(401);
  });
});
