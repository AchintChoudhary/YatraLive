import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { setupTestDB, clearTestDB, teardownTestDB } from './setup.js';

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Authentication & Session Management', () => {
  it('registers a driver with normalized Indian mobile number and prevents duplicate account', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ramesh Kumar',
      mobileNumber: '98765 43210',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.mobileNumber).toBe('+919876543210');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toBeTruthy();

    const dup = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Ramesh Duplicate',
      mobileNumber: '+919876543210',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('DUPLICATE_ACCOUNT');
  });

  it('rejects invalid login and enforces role-based authorization', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Anita Sharma',
      mobileNumber: '9876500001',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'PASSENGER',
    });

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

    // Passenger cannot access driver-only bus creation endpoint
    const forbidden = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Test Bus', registrationNumber: 'MP09AB1234' });
    expect(forbidden.status).toBe(403);

    // Unauthenticated request fails
    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);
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
});
