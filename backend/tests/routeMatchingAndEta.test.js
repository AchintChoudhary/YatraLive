import { describe, it, expect } from 'vitest';
import { buildRouteSegmentsAndCumulativeDistances } from '../utils/geoMath.js';
import { evaluateTripMatch } from '../services/routeMatchingService.js';
import { calculateTripEta } from '../services/etaService.js';

function createMockTrip({
  coordinates,
  stops = [],
  pickupPolicy = 'FIXED_STOPS',
  busLatLng,
  busProgressMeters = 0,
  trackingStatus = 'LIVE',
  routeDeviationStatus = 'ON_ROUTE',
  speed = 10,
}) {
  const geometry = { type: 'LineString', coordinates };
  const { routeSegments, cumulativeDistances, totalDistanceMeters } =
    buildRouteSegmentsAndCumulativeDistances(geometry);

  return {
    _id: '507f1f77bcf86cd799439011',
    busId: { _id: '507f1f77bcf86cd799439012', busName: 'City Express', registrationNumber: 'MP09AB1234' },
    status: 'ACTIVE',
    trackingStatus,
    routeDeviationStatus,
    lastUpdatedAt: new Date(),
    routeProgress: { progressMeters: busProgressMeters, progressRatio: 0, distanceFromRouteMeters: 0 },
    latestLocation: {
      type: 'Point',
      coordinates: [busLatLng.lng, busLatLng.lat],
      speed,
      timestamp: new Date(),
    },
    confirmedRouteSnapshot: {
      routeName: 'Indore to Ujjain',
      startLocation: { name: 'Indore', coordinates: coordinates[0] },
      destination: { name: 'Ujjain', coordinates: coordinates[coordinates.length - 1] },
      stops,
      geometry,
      routeSegments,
      cumulativeDistances,
      distanceMeters: Math.round(totalDistanceMeters),
      estimatedDurationSeconds: 3600,
      pickupPolicy,
      approvedPickupPoints: [],
      approvedPickupZones: [],
      routeVersion: 1,
    },
  };
}

// Indore -> Sanwer -> Ujjain route
const INDORE_UJJAIN_COORDS = [
  [75.8577, 22.7196], // Indore (0 km)
  [75.8280, 22.9710], // Sanwer (~28 km)
  [75.7849, 23.1765], // Ujjain (~51 km)
];

const STOPS = [
  { name: 'Sanwer Bus Stand', coordinates: [75.8280, 22.9710], order: 0, allowPickup: true, allowDropoff: true },
];

describe('Route Matching & ETA Engine', () => {
  it('matches an intermediate passenger pickup (Sanwer -> Ujjain) when bus is in Indore', () => {
    const trip = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      stops: STOPS,
      busLatLng: { lat: 22.7196, lng: 75.8577 },
      busProgressMeters: 0,
    });

    const match = evaluateTripMatch(
      trip,
      { lat: 22.9710, lng: 75.8280 }, // Sanwer
      { lat: 23.1765, lng: 75.7849 }, // Ujjain
    );

    expect(match).not.toBeNull();
    expect(match.eligiblePickup.name).toBe('Sanwer Bus Stand');
    expect(match.eta.status).toBe('ESTIMATED');
    expect(match.eta.etaMinutes).toBeGreaterThan(0);
  });

  it('rejects bus that has already passed the passenger pickup point', () => {
    const trip = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      stops: STOPS,
      busLatLng: { lat: 23.08, lng: 75.80 },
      busProgressMeters: 40000, // 40km along route, well past Sanwer (28km)
    });

    const match = evaluateTripMatch(
      trip,
      { lat: 22.9710, lng: 75.8280 }, // Sanwer
      { lat: 23.1765, lng: 75.7849 }, // Ujjain
    );

    expect(match).toBeNull();
  });

  it('rejects reverse direction (destination before pickup)', () => {
    const trip = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      stops: STOPS,
      busLatLng: { lat: 22.7196, lng: 75.8577 },
      busProgressMeters: 0,
    });

    const match = evaluateTripMatch(
      trip,
      { lat: 23.1765, lng: 75.7849 }, // Ujjain as pickup
      { lat: 22.7196, lng: 75.8577 }, // Indore as destination
    );

    expect(match).toBeNull();
  });

  it('supports flexible pickup and marks roadside safety confirmation', () => {
    const trip = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      pickupPolicy: 'FLEXIBLE_PICKUP',
      busLatLng: { lat: 22.7196, lng: 75.8577 },
      busProgressMeters: 0,
    });

    const match = evaluateTripMatch(
      trip,
      { lat: 22.9710, lng: 75.8285 },
      { lat: 23.1765, lng: 75.7849 },
    );

    expect(match).not.toBeNull();
    expect(match.eligiblePickup.requiresConfirmation).toBe(true);
  });

  it('handles zero speed without NaN and suspends ETA on route deviation', () => {
    const tripZeroSpeed = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      stops: STOPS,
      busLatLng: { lat: 22.7196, lng: 75.8577 },
      speed: 0,
    });
    const etaZero = calculateTripEta({
      trip: tripZeroSpeed,
      pickupProgressMeters: 28000,
      destinationProgressMeters: 51000,
    });
    expect(etaZero.status).toBe('ESTIMATED');
    expect(Number.isFinite(etaZero.etaMinutes)).toBe(true);

    const deviatedTrip = createMockTrip({
      coordinates: INDORE_UJJAIN_COORDS,
      stops: STOPS,
      busLatLng: { lat: 22.7196, lng: 75.8577 },
      routeDeviationStatus: 'DEVIATED',
    });
    const etaDeviated = calculateTripEta({
      trip: deviatedTrip,
      pickupProgressMeters: 28000,
      destinationProgressMeters: 51000,
    });
    expect(etaDeviated.status).toBe('UNAVAILABLE');
    expect(etaDeviated.etaMinutes).toBeNull();
  });
});
