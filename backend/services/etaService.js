import env from '../config/env.js';

const etaCache = new Map();

const MIN_REALISTIC_SPEED_MPS = 4.0; // ~14.4 km/h
const MAX_REALISTIC_SPEED_MPS = 22.0; // ~79.2 km/h
const STOP_DWELL_SECONDS = 30;

function countUpcomingStops(stops, busProgressMeters, targetProgressMeters, totalDistanceMeters) {
  if (!Array.isArray(stops) || stops.length === 0 || totalDistanceMeters <= 0) {
    return 0;
  }
  // Approximate stop count proportionally if stop progress is not stored individually
  const ratio = Math.max(0, Math.min(1, (targetProgressMeters - busProgressMeters) / totalDistanceMeters));
  return Math.round(stops.length * ratio);
}

/**
 * Calculate road-based ETA from current bus route progress to pickup and destination.
 */
export function calculateTripEta({ trip, pickupProgressMeters, destinationProgressMeters }) {
  const snapshot = trip.confirmedRouteSnapshot || {};
  const busProgressMeters = trip.routeProgress?.progressMeters ?? 0;
  const remainingToPickupMeters = Math.max(0, Math.round(pickupProgressMeters - busProgressMeters));
  const remainingToDestMeters = Math.max(
    remainingToPickupMeters,
    Math.round((destinationProgressMeters ?? snapshot.distanceMeters ?? 0) - busProgressMeters),
  );

  if (trip.trackingStatus === 'UNAVAILABLE') {
    return {
      status: 'UNAVAILABLE',
      label: 'ETA unavailable',
      etaMinutes: null,
      etaRangeMinutes: null,
      destinationEtaMinutes: null,
      remainingDistanceMeters: remainingToPickupMeters,
      calculatedAt: new Date().toISOString(),
    };
  }

  if (trip.routeDeviationStatus === 'DEVIATED') {
    return {
      status: 'UNAVAILABLE',
      label: 'Route deviation detected — ETA unavailable',
      etaMinutes: null,
      etaRangeMinutes: null,
      destinationEtaMinutes: null,
      remainingDistanceMeters: remainingToPickupMeters,
      calculatedAt: new Date().toISOString(),
    };
  }

  if (trip.trackingStatus === 'DELAYED') {
    return {
      status: 'UNCERTAIN',
      label: 'Delayed — ETA uncertain',
      etaMinutes: null,
      etaRangeMinutes: null,
      destinationEtaMinutes: null,
      remainingDistanceMeters: remainingToPickupMeters,
      calculatedAt: new Date().toISOString(),
    };
  }

  if (trip.routeDeviationStatus === 'STATIONARY') {
    return {
      status: 'STATIONARY',
      label: 'Bus is stationary — ETA uncertain',
      etaMinutes: null,
      etaRangeMinutes: null,
      destinationEtaMinutes: null,
      remainingDistanceMeters: remainingToPickupMeters,
      calculatedAt: new Date().toISOString(),
    };
  }

  const tripId = trip._id.toString();
  const cacheKey = `${tripId}:${Math.round(busProgressMeters / 100)}:${Math.round(pickupProgressMeters / 100)}`;
  const cached = etaCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < env.ETA_REFRESH_INTERVAL_MS) {
    return cached.value;
  }

  // Baseline route speed from confirmed route distance & duration
  const totalDist = snapshot.distanceMeters || 1;
  const totalDur = snapshot.estimatedDurationSeconds || totalDist / 10;
  const baselineSpeedMps = Math.max(
    MIN_REALISTIC_SPEED_MPS,
    Math.min(MAX_REALISTIC_SPEED_MPS, totalDist / Math.max(1, totalDur)),
  );

  // Blend with live GPS speed only if valid and moving (> 1.5 m/s) to avoid div-by-zero
  const gpsSpeed = trip.latestLocation?.speed;
  let effectiveSpeedMps = baselineSpeedMps;
  if (typeof gpsSpeed === 'number' && Number.isFinite(gpsSpeed) && gpsSpeed > 1.5) {
    const clampedGpsSpeed = Math.max(MIN_REALISTIC_SPEED_MPS, Math.min(MAX_REALISTIC_SPEED_MPS, gpsSpeed));
    effectiveSpeedMps = baselineSpeedMps * 0.65 + clampedGpsSpeed * 0.35;
  }

  const upcomingStopsCount = countUpcomingStops(
    snapshot.stops,
    busProgressMeters,
    pickupProgressMeters,
    totalDist,
  );
  const stopDelaySeconds = upcomingStopsCount * STOP_DWELL_SECONDS;

  const etaSeconds = remainingToPickupMeters / effectiveSpeedMps + stopDelaySeconds;
  const etaMinutes = Math.max(1, Math.round(etaSeconds / 60));
  const minMinutes = Math.max(1, Math.floor(etaMinutes * 0.85));
  const maxMinutes = Math.max(minMinutes + 1, Math.ceil(etaMinutes * 1.2));

  const destSeconds = remainingToDestMeters / effectiveSpeedMps + stopDelaySeconds;
  const destinationEtaMinutes = Math.max(etaMinutes, Math.round(destSeconds / 60));

  const result = {
    status: 'ESTIMATED',
    label: remainingToPickupMeters <= 120 ? 'Arriving now' : `Approximately ${etaMinutes} min`,
    labelRange:
      remainingToPickupMeters <= 120
        ? 'Arriving now'
        : `Approximately ${minMinutes}–${maxMinutes} min`,
    etaMinutes,
    etaRangeMinutes: [minMinutes, maxMinutes],
    destinationEtaMinutes,
    remainingDistanceMeters: remainingToPickupMeters,
    calculatedAt: new Date().toISOString(),
  };

  if (etaCache.size > 500) {
    const firstKey = etaCache.keys().next().value;
    if (firstKey) etaCache.delete(firstKey);
  }
  etaCache.set(cacheKey, { ts: Date.now(), value: result });
  return result;
}
