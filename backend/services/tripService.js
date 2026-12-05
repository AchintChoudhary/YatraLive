import Bus from '../models/Bus.js';
import Route from '../models/Route.js';
import Trip from '../models/Trip.js';
import PassengerTrackingHistory from '../models/PassengerTrackingHistory.js';
import PickupRequest from '../models/PickupRequest.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/apiResponse.js';
import { isValidCoordinate, projectPointOntoRoute } from '../utils/geoMath.js';

const MAX_START_ACCURACY_METERS = 150;

function buildRouteSnapshot(route) {
  return {
    routeId: route._id.toString(),
    routeName: route.routeName,
    startLocation: route.startLocation,
    destination: route.destination,
    waypoints: route.waypoints,
    stops: route.stops,
    geometry: route.geometry,
    routeSegments: route.routeSegments,
    cumulativeDistances: route.cumulativeDistances,
    distanceMeters: route.distanceMeters,
    estimatedDurationSeconds: route.estimatedDurationSeconds,
    pickupPolicy: route.pickupPolicy,
    approvedPickupPoints: route.approvedPickupPoints,
    approvedPickupZones: route.approvedPickupZones,
    routeVersion: route.routeVersion,
  };
}

export async function startTrip({ driverId, busId, routeId, location }) {
  if (!location || !isValidCoordinate(location.lat, location.lng)) {
    throw new AppError('Valid GPS location is required to start a trip', 400, 'INVALID_COORDINATES');
  }
  if (typeof location.accuracy === 'number' && location.accuracy > MAX_START_ACCURACY_METERS) {
    throw new AppError(
      `GPS accuracy (${Math.round(location.accuracy)}m) is too low to start a trip. Move to an open area.`,
      422,
      'POOR_GPS_ACCURACY',
    );
  }

  const [bus, route] = await Promise.all([Bus.findById(busId), Route.findById(routeId)]);
  if (!bus) {
    throw new AppError('Selected bus not found', 404, 'BUS_NOT_FOUND');
  }
  if (bus.driverId.toString() !== driverId) {
    throw new AppError('You do not own the selected bus', 403, 'FORBIDDEN');
  }
  if (!route) {
    throw new AppError('Selected route not found', 404, 'ROUTE_NOT_FOUND');
  }
  if (route.driverId.toString() !== driverId) {
    throw new AppError('You do not own the selected route', 403, 'FORBIDDEN');
  }
  if (!route.isConfirmed) {
    throw new AppError('Route must be previewed and confirmed before starting a trip', 400, 'ROUTE_NOT_CONFIRMED');
  }

  const [existingDriverTrip, existingBusTrip] = await Promise.all([
    Trip.findOne({ driverId, status: 'ACTIVE' }),
    Trip.findOne({ busId, status: 'ACTIVE' }),
  ]);

  if (existingDriverTrip) {
    throw new AppError('You already have an active trip running', 409, 'ACTIVE_DRIVER_TRIP_EXISTS');
  }
  if (existingBusTrip) {
    throw new AppError('This bus already has an active trip running', 409, 'ACTIVE_BUS_TRIP_EXISTS');
  }

  const snapshot = buildRouteSnapshot(route);
  const projection = projectPointOntoRoute(
    { lat: location.lat, lng: location.lng },
    snapshot.routeSegments,
    snapshot.distanceMeters,
  );

  const now = new Date();
  try {
    const trip = await Trip.create({
      driverId,
      busId,
      busSnapshot: {
        busName: bus.busName,
        registrationNumber: bus.registrationNumber,
      },
      routeId,
      confirmedRouteSnapshot: snapshot,
      status: 'ACTIVE',
      trackingStatus: 'LIVE',
      startedAt: now,
      lastUpdatedAt: now,
      lastSequenceNumber: 1,
      currentSegmentIndex: projection ? projection.segmentIndex : 0,
      routeProgress: {
        progressMeters: projection ? Math.round(projection.progressMeters) : 0,
        progressRatio: projection ? Number(projection.progressRatio.toFixed(4)) : 0,
        distanceFromRouteMeters: projection ? Math.round(projection.distanceFromRouteMeters) : 0,
      },
      routeDeviationStatus:
        projection && projection.distanceFromRouteMeters > 350 ? 'DEVIATED' : 'ON_ROUTE',
      latestLocation: {
        type: 'Point',
        coordinates: [location.lng, location.lat],
        accuracy: location.accuracy ?? null,
        speed: location.speed ?? null,
        heading: location.heading ?? null,
        timestamp: location.timestamp ? new Date(location.timestamp) : now,
      },
    });

    await trip.populate('busId', 'busName registrationNumber ownershipVerificationStatus');
    return trip;
  } catch (err) {
    if (err && err.code === 11000) {
      throw new AppError('An active trip already exists for this driver or bus', 409, 'ACTIVE_TRIP_EXISTS');
    }
    throw err;
  }
}

export async function getActiveTripForDriver(driverId) {
  return Trip.findOne({ driverId, status: 'ACTIVE' })
    .populate('busId', 'busName registrationNumber ownershipVerificationStatus')
    .sort({ startedAt: -1 });
}

export async function getDriverTripHistory(driverId, { page = 1, limit = 10 } = {}) {
  const skip = (page - 1) * limit;
  const [trips, total] = await Promise.all([
    Trip.find({ driverId })
      .populate('busId', 'busName registrationNumber')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit),
    Trip.countDocuments({ driverId }),
  ]);

  return {
    trips,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getTripByIdForUser(tripId, user) {
  const trip = await Trip.findById(tripId)
    .populate('busId', 'busName registrationNumber ownershipVerificationStatus')
    .populate('driverId', 'fullName verificationStatus');

  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }

  const isDriverOwner = trip.driverId._id.toString() === user._id.toString();

  if (user.role === 'DRIVER' && !isDriverOwner) {
    throw new AppError('You are not authorized to view this trip', 403, 'FORBIDDEN');
  }

  // Never expose completed-trip driver locations to passengers unless they have a tracking record (and even then omit raw coordinates when ended)
  if (user.role === 'PASSENGER' && trip.status !== 'ACTIVE') {
    const obj = trip.toObject();
    delete obj.latestLocation;
    return obj;
  }

  return trip;
}

async function finalizePassengersAndRequests(tripId) {
  const now = new Date();
  await Promise.all([
    PassengerTrackingHistory.updateMany(
      { tripId, status: 'TRACKING' },
      { $set: { status: 'BUS_TRIP_ENDED', trackingEndedAt: now } },
    ),
    PickupRequest.updateMany(
      { tripId, status: 'PENDING' },
      { $set: { status: 'EXPIRED', respondedAt: now } },
    ),
  ]);
}

export async function stopTrip(tripId, driverId) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }
  if (trip.driverId.toString() !== driverId) {
    throw new AppError('You are not authorized to stop this trip', 403, 'FORBIDDEN');
  }
  if (trip.status !== 'ACTIVE') {
    throw new AppError('Trip is already ended', 409, 'TRIP_NOT_ACTIVE');
  }

  trip.status = 'COMPLETED';
  trip.endedAt = new Date();
  await trip.save();

  await finalizePassengersAndRequests(trip._id);
  return trip;
}

export async function interruptTrip(tripId, driverId, reason) {
  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }
  if (trip.driverId.toString() !== driverId) {
    throw new AppError('You are not authorized to interrupt this trip', 403, 'FORBIDDEN');
  }
  if (trip.status !== 'ACTIVE') {
    throw new AppError('Trip is already ended', 409, 'TRIP_NOT_ACTIVE');
  }

  trip.status = 'INTERRUPTED';
  trip.endedAt = new Date();
  trip.interruptionReason = reason;
  await trip.save();

  await finalizePassengersAndRequests(trip._id);
  return trip;
}

export async function updateActiveTripRoute(tripId, driverId, newRouteId) {
  const [trip, route] = await Promise.all([Trip.findById(tripId), Route.findById(newRouteId)]);
  if (!trip) throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  if (trip.driverId.toString() !== driverId) throw new AppError('Forbidden', 403, 'FORBIDDEN');
  if (trip.status !== 'ACTIVE') throw new AppError('Trip is not active', 409, 'TRIP_NOT_ACTIVE');
  if (!route) throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
  if (route.driverId.toString() !== driverId) throw new AppError('Forbidden', 403, 'FORBIDDEN');
  if (!route.isConfirmed) throw new AppError('New route must be confirmed first', 400, 'ROUTE_NOT_CONFIRMED');

  route.routeVersion += 1;
  await route.save();

  trip.routeId = route._id;
  trip.confirmedRouteSnapshot = buildRouteSnapshot(route);
  trip.routeDeviationStatus = 'ON_ROUTE';
  await trip.save();

  return trip;
}

/**
 * Recover active trips after backend restart: mark stale trips as DELAYED or UNAVAILABLE
 * so stale coordinates are never presented as LIVE.
 */
export async function recoverActiveTripsOnStartup() {
  const now = Date.now();
  const delayedCutoff = new Date(now - env.GPS_DELAYED_THRESHOLD_MS);
  const unavailableCutoff = new Date(now - env.GPS_UNAVAILABLE_THRESHOLD_MS);

  const [unavailableRes, delayedRes] = await Promise.all([
    Trip.updateMany(
      { status: 'ACTIVE', lastUpdatedAt: { $lte: unavailableCutoff } },
      { $set: { trackingStatus: 'UNAVAILABLE' } },
    ),
    Trip.updateMany(
      {
        status: 'ACTIVE',
        lastUpdatedAt: { $gt: unavailableCutoff, $lte: delayedCutoff },
      },
      { $set: { trackingStatus: 'DELAYED' } },
    ),
  ]);

  logger.info(
    {
      unavailableRecovered: unavailableRes.modifiedCount,
      delayedRecovered: delayedRes.modifiedCount,
    },
    'Recovered active trip tracking freshness states after startup',
  );
}
