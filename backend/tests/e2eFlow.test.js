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

describe('End-to-End Driver & Passenger Journey', () => {
  it('completes full driver trip lifecycle and passenger discovery, tracking, and history', async () => {
    // 1. Driver registers directly without OTP
    const dReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Suresh Patel',
      mobileNumber: '9876540001',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'DRIVER',
    });
    expect(dReg.status).toBe(201);
    const driverToken = dReg.body.data.accessToken;

    // 2. Driver registers bus
    const busRes = await request(app)
      .post('/api/v1/buses')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ busName: 'Narmada Travels', registrationNumber: 'MP09FA4321' });
    expect(busRes.status).toBe(201);
    const busId = busRes.body.data.bus._id;

    // 3. Driver creates and confirms route
    const routeRes = await request(app)
      .post('/api/v1/routes')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        startLocation: { name: 'Indore', coordinates: [75.8577, 22.7196] },
        destination: { name: 'Ujjain', coordinates: [75.7849, 23.1765] },
        stops: [
          { name: 'Sanwer', coordinates: [75.8280, 22.9710], order: 0, allowPickup: true, allowDropoff: true },
        ],
        geometry: {
          type: 'LineString',
          coordinates: [
            [75.8577, 22.7196],
            [75.8280, 22.9710],
            [75.7849, 23.1765],
          ],
        },
        estimatedDurationSeconds: 3600,
        pickupPolicy: 'FIXED_STOPS',
        isConfirmed: true,
      });
    expect(routeRes.status).toBe(201);
    const routeId = routeRes.body.data.route._id;

    // 4. Driver starts trip
    const tripRes = await request(app)
      .post('/api/v1/trips/start')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        busId,
        routeId,
        location: { lat: 22.7196, lng: 75.8577, accuracy: 10 },
      });
    expect(tripRes.status).toBe(201);
    const tripId = tripRes.body.data.trip._id;

    // 5. Passenger registers and searches intermediate pickup (Sanwer -> Ujjain)
    const pReg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Meera Joshi',
      mobileNumber: '9876540002',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'PASSENGER',
    });
    expect(pReg.status).toBe(201);
    const passengerToken = pReg.body.data.accessToken;

    const searchRes = await request(app)
      .post('/api/v1/passenger/search')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        pickup: { lat: 22.9710, lng: 75.8280 },
        destination: { lat: 23.1765, lng: 75.7849 },
      });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.count).toBe(1);
    expect(searchRes.body.data.buses[0].bus.registrationNumber).toBe('MP09FA4321');

    // 6. Passenger starts live tracking (and duplicate call returns same record)
    const trackPayload = {
      tripId,
      pickupLocation: { name: 'Sanwer', coordinates: [75.8280, 22.9710] },
      destination: { name: 'Ujjain', coordinates: [75.7849, 23.1765] },
    };
    const track1 = await request(app)
      .post('/api/v1/passenger/tracking/start')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send(trackPayload);
    expect(track1.status).toBe(201);

    const track2 = await request(app)
      .post('/api/v1/passenger/tracking/start')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send(trackPayload);
    expect(track2.body.data.tracking._id).toBe(track1.body.data.tracking._id);

    // 7. Driver stops trip
    const stopRes = await request(app)
      .post(`/api/v1/trips/${tripId}/stop`)
      .set('Authorization', `Bearer ${driverToken}`);
    expect(stopRes.status).toBe(200);

    // 8. Bus disappears from search results
    const searchAfterStop = await request(app)
      .post('/api/v1/passenger/search')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        pickup: { lat: 22.9710, lng: 75.8280 },
        destination: { lat: 23.1765, lng: 75.7849 },
      });
    expect(searchAfterStop.body.data.count).toBe(0);

    // 9. History records preserved for both
    const [driverHist, passengerHist] = await Promise.all([
      request(app).get('/api/v1/trips/history').set('Authorization', `Bearer ${driverToken}`),
      request(app).get('/api/v1/passenger/history').set('Authorization', `Bearer ${passengerToken}`),
    ]);
    expect(driverHist.body.data.trips.length).toBe(1);
    expect(passengerHist.body.data.records.length).toBe(1);
    expect(passengerHist.body.data.records[0].status).toBe('BUS_TRIP_ENDED');
  });
});
