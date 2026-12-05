import Trip from '../models/Trip.js';
import LocationHistory from '../models/LocationHistory.js';
import PassengerTrackingHistory from '../models/PassengerTrackingHistory.js';
import { AppError } from '../utils/apiResponse.js';
import {
  haversineDistanceMeters,
  isValidCoordinate,
  projectPointOntoRoute,
} from '../utils/geoMath.js';

const MAX_ACCEPTABLE_ACCURACY_METERS = 300;
const MAX_REALISTIC_BUS_SPEED_MPS = 45; // ~162 km/h
const ROUTE_DEVIATION_THRESHOLD_METERS = 350;
const STATIONARY_THRESHOLD_MS = 120000;

export async function processDriverLocationUpdate({
  tripId,
  driverId,
  lat,
  lng,
  accuracy = null,
  speed = null,
  heading = null,
  timestamp,
  sequenceNumber,
}) {
  if (!isValidCoordinate(lat, lng)) {
    throw new AppError('Invalid GPS coordinates', 400, 'INVALID_COORDINATES');
  }

  if (typeof accuracy === 'number' && accuracy > MAX_ACCEPTABLE_ACCURACY_METERS) {
    throw new AppError(
      `GPS accuracy (${Math.round(accuracy)}m) is too poor to update live location`,
      422,
      'POOR_GPS_ACCURACY',
    );
  }

  if (!Number.isInteger(sequenceNumber) || sequenceNumber < 1) {
    throw new AppError('Valid positive sequenceNumber is required', 400, 'INVALID_SEQUENCE');
  }

  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }
  if (trip.driverId.toString() !== driverId) {
    throw new AppError('You are not authorized to update this trip', 403, 'FORBIDDEN');
  }
  if (trip.status !== 'ACTIVE') {
    throw new AppError('Cannot update location for an inactive trip', 409, 'TRIP_NOT_ACTIVE');
  }

  if (sequenceNumber <= trip.lastSequenceNumber) {
    throw new AppError('Out-of-order or duplicate GPS update rejected', 409, 'STALE_SEQUENCE');
  }

  const gpsTime = timestamp ? new Date(timestamp) : new Date();
  if (Number.isNaN(gpsTime.getTime())) {
    throw new AppError('Invalid GPS timestamp', 400, 'INVALID_TIMESTAMP');
  }

  if (trip.latestLocation?.timestamp && gpsTime.getTime() < new Date(trip.latestLocation.timestamp).getTime() - 5000) {
    throw new AppError('Outdated queued GPS coordinate rejected', 409, 'STALE_TIMESTAMP');
  }

  // Unrealistic GPS jump detection
  if (trip.latestLocation?.coordinates?.length === 2 && trip.latestLocation.timestamp) {
    const [prevLng, prevLat] = trip.latestLocation.coordinates;
    const distMeters = haversineDistanceMeters(prevLat, prevLng, lat, lng);
    const dtSeconds = Math.max(1, (gpsTime.getTime() - new Date(trip.latestLocation.timestamp).getTime()) / 1000);
    const impliedSpeed = distMeters / dtSeconds;
    if (distMeters > 200 && impliedSpeed > MAX_REALISTIC_BUS_SPEED_MPS) {
      throw new AppError('Unrealistic GPS jump detected and rejected', 422, 'UNREALISTIC_GPS_JUMP');
    }
  }

  const snapshot = trip.confirmedRouteSnapshot || {};
  const projection = projectPointOntoRoute(
    { lat, lng },
    snapshot.routeSegments || [],
    snapshot.distanceMeters || 0,
    {
      preferredSegmentIndex: trip.currentSegmentIndex,
      minProgressMeters: trip.routeProgress?.progressMeters ?? null,
      headingDegrees: typeof heading === 'number' ? heading : null,
    },
  );

  const distanceFromRouteMeters = projection ? Math.round(projection.distanceFromRouteMeters) : 0;
  const progressMeters = projection ? Math.round(projection.progressMeters) : 0;
  const progressRatio = projection ? Number(projection.progressRatio.toFixed(4)) : 0;
  const currentSegmentIndex = projection ? projection.segmentIndex : trip.currentSegmentIndex;

  // Stationary & deviation detection
  let movedMeters = 999;
  if (trip.latestLocation?.coordinates?.length === 2) {
    const [prevLng, prevLat] = trip.latestLocation.coordinates;
    movedMeters = haversineDistanceMeters(prevLat, prevLng, lat, lng);
  }

  let stationarySince = trip.stationarySince;
  const isSlowOrStopped = (typeof speed === 'number' && speed < 0.8) || movedMeters < 10;
  if (isSlowOrStopped) {
    if (!stationarySince) stationarySince = gpsTime;
  } else {
    stationarySince = null;
  }

  let routeDeviationStatus = 'ON_ROUTE';
  if (distanceFromRouteMeters > ROUTE_DEVIATION_THRESHOLD_METERS) {
    routeDeviationStatus = 'DEVIATED';
  } else if (stationarySince && gpsTime.getTime() - new Date(stationarySince).getTime() >= STATIONARY_THRESHOLD_MS) {
    routeDeviationStatus = 'STATIONARY';
  }

  const now = new Date();
  const updatedTrip = await Trip.findOneAndUpdate(
    {
      _id: tripId,
      driverId,
      status: 'ACTIVE',
      lastSequenceNumber: { $lt: sequenceNumber },
    },
    {
      $set: {
        trackingStatus: 'LIVE',
        lastUpdatedAt: now,
        lastSequenceNumber: sequenceNumber,
        currentSegmentIndex,
        routeDeviationStatus,
        stationarySince,
        routeProgress: {
          progressMeters,
          progressRatio,
          distanceFromRouteMeters,
        },
        latestLocation: {
          type: 'Point',
          coordinates: [lng, lat],
          accuracy,
          speed: typeof speed === 'number' && speed >= 0 ? speed : null,
          heading: typeof heading === 'number' && heading >= 0 ? heading : null,
          timestamp: gpsTime,
        },
      },
    },
    { new: true },
  );

  if (!updatedTrip) {
    throw new AppError('Concurrent or stale GPS update rejected', 409, 'STALE_SEQUENCE');
  }

  await LocationHistory.create({
    tripId: updatedTrip._id,
    coordinates: [lng, lat],
    accuracy,
    speed: typeof speed === 'number' && speed >= 0 ? speed : null,
    heading: typeof heading === 'number' && heading >= 0 ? heading : null,
    timestamp: gpsTime,
    sequenceNumber,
  });

  if (trip.trackingStatus !== 'LIVE') {
    await PassengerTrackingHistory.updateMany(
      { tripId: updatedTrip._id, status: 'TRACKING_UNAVAILABLE' },
      { $set: { status: 'TRACKING' } },
    );
  }

  return {
    trip: updatedTrip,
    wasRestored: trip.trackingStatus !== 'LIVE',
  };
}
