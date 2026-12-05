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
    [75.8577, 22.7196],
    [75.82, 22.88],
    [75.7849, 23.1765],
  ],
};

async function registerVerifiedDriver(mobileNumber, fullName = 'Driver One') {
  const regRes = await request(app).post('/api/v1/auth/register').send({
    fullName,
    mobileNumber,
    password: 'Password123',
    confirmPassword: 'Password123',
    role: 'DRIVER',
  });
  return regRes.body.data.accessToken;
}

describe('One-Bus-Per-Driver, Bus Editing, Trip Lifecycle & GPS Validation', () => {
  it('allows first bus, blocks second bus (sequential & concurrent), allows different drivers, and disables delete', async () => {
    const token1 = await registerVerifiedDriver('9876511111', 'Driver One');
    const token2 = await registerVerifiedDriver('9876522222', 'Driver Two');

    // Concurrent bus registration for same driver -> only 1 succeeds
    const [b1, b2] = await Promise.all([
      request(app)
        .post('/api/v1/buses')
        .set('Authorization', `Bearer ${token1}`)
        .send({ busName: 'Malwa Express', registrationNumber: 'MP09AB1234' }),
      request(app)
        .post('/api/v1/buses')
        .set('Authorization', `Bearer ${token1}`)
        .send({ busName: 'Malwa Second', registrationNumber: 'MP09AB5678' }),
    ]);

    expect([b1.status, b2.status].sort()).toEqual([201, 409]);
    const createdBus = b1.status === 201 ? b1.body.data.bus : b2.body.data.bus;

    // Sequential second bus attempt rejected
    const secondAttempt = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token1}`)
      .send({ busName: 'Another Bus', registrationNumber: 'MP09AB9999' });
    expect(secondAttempt.status).toBe(409);
    expect(secondAttempt.body.code).toBe('DRIVER_BUS_LIMIT_REACHED');

    // Different driver can register their own bus
    const driver2Bus = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token2}`)
      .send({ busName: 'Ujjain Express', registrationNumber: 'MP13CD4321' });
    expect(driver2Bus.status).toBe(201);

    // Driver 1 cannot use Driver 2's registration number
    const dupRegEdit = await request(app)
      .patch(`/api/v1/buses/${createdBus._id}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ registrationNumber: 'MP13CD4321' });
    expect(dupRegEdit.status).toBe(409);

    // Driver 2 cannot edit Driver 1's bus
    const unauthEdit = await request(app)
      .patch(`/api/v1/buses/${createdBus._id}`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ busName: 'Hijacked' });
    expect(unauthEdit.status).toBe(403);

    // Driver 1 can edit bus name and registration number
    const editRes = await request(app)
      .patch(`/api/v1/buses/${createdBus._id}`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ busName: 'Malwa Superfast', registrationNumber: 'MP09XY4321' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.bus.busName).toBe('Malwa Superfast');
    expect(editRes.body.data.bus.registrationNumber).toBe('MP09XY4321');
    expect(editRes.body.data.bus.ownershipVerificationStatus).toBe('UNVERIFIED');

    // Bus deletion is disabled
    const delRes = await request(app)
      .delete(`/api/v1/buses/${createdBus._id}`)
      .set('Authorization', `Bearer ${token1}`);
    expect(delRes.status).toBe(403);
    expect(delRes.body.code).toBe('BUS_DELETION_DISABLED');
  });

  it('blocks bus edits during active trip, validates GPS updates, and preserves trip busSnapshot after editing bus', async () => {
    const token = await registerVerifiedDriver('9876533333', 'Driver Three');
    const busRes = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Initial Bus', registrationNumber: 'MP09AA1111' });
    const bus = busRes.body.data.bus;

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
    const route = routeRes.body.data.route;

    const startRes = await request(app)
      .post('/api/v1/trips/start')
      .set('Authorization', `Bearer ${token}`)
      .send({
        busId: bus._id,
        routeId: route._id,
        location: { lat: 22.7196, lng: 75.8577, accuracy: 15 },
      });
    expect(startRes.status).toBe(201);
    const activeTrip = startRes.body.data.trip;

    // Cannot edit bus while trip is active
    const editDuringTrip = await request(app)
      .patch(`/api/v1/buses/${bus._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Updated Name' });
    expect(editDuringTrip.status).toBe(409);

    // Valid GPS update
    const validLoc = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/location`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        lat: 22.72,
        lng: 75.8576,
        accuracy: 12,
        speed: 10,
        timestamp: new Date(Date.now() + 5000).toISOString(),
        sequenceNumber: 2,
      });
    expect(validLoc.status).toBe(200);

    // Stop trip
    const stopRes = await request(app)
      .post(`/api/v1/trips/${activeTrip._id}/stop`)
      .set('Authorization', `Bearer ${token}`);
    expect(stopRes.status).toBe(200);

    // Edit bus after trip stops
    await request(app)
      .patch(`/api/v1/buses/${bus._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ busName: 'Renamed Bus', registrationNumber: 'MP09ZZ9999' });

    // Trip history preserves original busSnapshot
    const histRes = await request(app)
      .get('/api/v1/trips/history')
      .set('Authorization', `Bearer ${token}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.trips[0].busSnapshot).toEqual({
      busName: 'Initial Bus',
      registrationNumber: 'MP09AA1111',
    });
  });
});
