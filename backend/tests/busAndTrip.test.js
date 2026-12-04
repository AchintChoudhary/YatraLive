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

const SAMPLE_GEOMETRY = {
  type: 'LineString',
  coordinates: [
    [75.8577, 22.7196], // Indore
    [75.82, 22.88],
    [75.7849, 23.1765], // Ujjain
  ],
};

async function createDriverAndBus() {
  const driverRes = await request(app).post('/api/v1/auth/register').send({
    fullName: 'Driver One',
    mobileNumber: '9876511111',
    password: 'Password123',
    confirmPassword: 'Password123',
    role: 'DRIVER',
  });
  const token = driverRes.body.data.accessToken;

  const busRes = await request(app)
    .post('/api/v1/buses')
    .set('Authorization', `Bearer ${token}`)
    .send({ busName: 'Malwa Express', registrationNumber: 'MP-09-AB-1234' });

  const routeRes = await request(app)
    .post('/api/v1/routes')
    .set('Authorization', `Bearer ${token}`)
    .send({
      startLocation: { name: 'Indore', coordinates: [75.8577, 22.7196] },
      destination: { name: 'Ujjain', coordinates: [75.7849, 23.1765] },
      geometry: SAMPLE_GEOMETRY,
      estimatedDurationSeconds: 3600,
      pickupPolicy: 'FIXED_STOPS',
      isConfirmed: true,
    });

  return { token, bus: busRes.body.data.bus, route: routeRes.body.data.route };
}

describe('Bus Management, Trip Lifecycle & GPS Validation', () => {
  it('validates Indian registration numbers and rejects duplicates and unauthorized edits', async () => {
    const { token, bus } = await createDriverAndBus();
    expect(bus.registrationNumber).toBe('MP09AB1234');

    const badFormat = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Invalid', registrationNumber: 'INVALID-123' });
    expect(badFormat.status).toBe(400);

    const dupBus = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Dup', registrationNumber: 'MP09AB1234' });
    expect(dupBus.status).toBe(409);

    const otherDriver = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Driver Two',
      mobileNumber: '9876522222',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });
    const unauthEdit = await request(app)
      .patch(`/api/v1/buses/${bus._id}`)
      .set('Authorization', `Bearer ${otherDriver.body.data.accessToken}`)
      .send({ busName: 'Hijacked' });
    expect(unauthEdit.status).toBe(403);
  });

  it('prevents duplicate active trips, blocks bus edits during active trip, and validates GPS updates', async () => {
    const { token, bus, route } = await createDriverAndBus();

    // Simultaneous start trip requests
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/trips/start')
        .set('Authorization', `Bearer ${token}`)
        .send({
          busId: bus._id,
          routeId: route._id,
          location: { lat: 22.7196, lng: 75.8577, accuracy: 15 },
        }),
      request(app)
        .post('/api/v1/trips/start')
        .set('Authorization', `Bearer ${token}`)
        .send({
          busId: bus._id,
          routeId: route._id,
          location: { lat: 22.7196, lng: 75.8577, accuracy: 15 },
        }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const activeTrip = r1.status === 201 ? r1.body.data.trip : r2.body.data.trip;

    // Cannot edit bus while trip is active
    const editDuringTrip = await request(app)
      .patch(`/api/v1/buses/${bus._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Updated Name' });
    expect(editDuringTrip.status).toBe(409);

    // Poor accuracy rejected
    const poorAcc = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/location`)
      .set('Authorization', `Bearer ${token}`)
      .send({ lat: 22.725, lng: 75.855, accuracy: 500, sequenceNumber: 2 });
    expect(poorAcc.status).toBe(422);

    // Valid GPS update succeeds (~45m movement in 5s)
    const validLoc = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/location`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        lat: 22.7200,
        lng: 75.8576,
        accuracy: 12,
        speed: 10,
        timestamp: new Date(Date.now() + 5000).toISOString(),
        sequenceNumber: 2,
      });
    expect(validLoc.status).toBe(200);
    expect(validLoc.body.data.lastSequenceNumber).toBe(2);

    // Unrealistic GPS jump rejected (20km in 1s)
    const jumpLoc = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/location`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        lat: 22.90,
        lng: 75.85,
        accuracy: 12,
        timestamp: new Date(Date.now() + 6000).toISOString(),
        sequenceNumber: 3,
      });
    expect(jumpLoc.status).toBe(422);

    // Duplicate / out-of-order sequence rejected
    const dupSeq = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/location`)
      .set('Authorization', `Bearer ${token}`)
      .send({ lat: 22.75, lng: 75.84, accuracy: 12, sequenceNumber: 2 });
    expect(dupSeq.status).toBe(409);

    // Stop trip
    const stopRes = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/stop`)
      .set('Authorization', `Bearer ${token}`);
    expect(stopRes.status).toBe(200);
    expect(stopRes.body.data.trip.status).toBe('COMPLETED');
  });
});
