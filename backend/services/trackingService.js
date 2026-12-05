import Trip from '../models/Trip.js';
import PassengerTrackingHistory from '../models/PassengerTrackingHistory.js';
import { AppError } from '../utils/apiResponse.js';
import { evaluateTripMatch } from './routeMatchingService.js';

export async function startPassengerTracking({ passengerId, tripId, pickupLocation, destination }) {
  const trip = await Trip.findById(tripId).populate(
    'busId',
    'busName registrationNumber ownershipVerificationStatus',
  );

  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }
  if (trip.status !== 'ACTIVE') {
    throw new AppError('This bus trip has already ended', 409, 'TRIP_ENDED');
  }

  // Revalidate route match before opening live tracking (allow tracking even if temporarily unavailable or already passed)
  const match = evaluateTripMatch(
    trip,
    { lat: pickupLocation.coordinates[1], lng: pickupLocation.coordinates[0] },
    { lat: destination.coordinates[1], lng: destination.coordinates[0] },
  );

  if (!match) {
    throw new AppError(
      'This bus does not serve your requested route direction',
      409,
      'ROUTE_MATCH_INVALID',
    );
  }

  // Prevent duplicate active tracking record on repeated clicks or refresh
  const existing = await PassengerTrackingHistory.findOne({
    passengerId,
    tripId: trip._id,
    status: 'TRACKING',
  }).populate('busId', 'busName registrationNumber');

  if (existing) {
    return { tracking: existing, match, trip };
  }

  try {
    const tracking = await PassengerTrackingHistory.create({
      passengerId,
      tripId: trip._id,
      busId: trip.busId._id || trip.busId,
      busSnapshot: {
        busName: trip.busSnapshot?.busName || trip.busId?.busName,
        registrationNumber:
          trip.busSnapshot?.registrationNumber || trip.busId?.registrationNumber,
      },
      pickupLocation: {
        name: pickupLocation.name,
        address: pickupLocation.address || '',
        coordinates: pickupLocation.coordinates,
        eligibleStopName: match.eligiblePickup.name,
        requiresConfirmation: match.eligiblePickup.requiresConfirmation,
      },
      destination: {
        name: destination.name,
        address: destination.address || '',
        coordinates: destination.coordinates,
      },
      trackingStartedAt: new Date(),
      status: 'TRACKING',
    });

    await tracking.populate('busId', 'busName registrationNumber');
    return { tracking, match, trip };
  } catch (err) {
    if (err && err.code === 11000) {
      const dup = await PassengerTrackingHistory.findOne({
        passengerId,
        tripId: trip._id,
        status: 'TRACKING',
      }).populate('busId', 'busName registrationNumber');
      if (dup) return { tracking: dup, match, trip };
    }
    throw err;
  }
}

export async function getActiveTracking(passengerId) {
  const tracking = await PassengerTrackingHistory.findOne({
    passengerId,
    status: { $in: ['TRACKING', 'TRACKING_UNAVAILABLE'] },
  })
    .populate('busId', 'busName registrationNumber ownershipVerificationStatus')
    .sort({ trackingStartedAt: -1 });

  if (!tracking) return null;

  const trip = await Trip.findById(tracking.tripId).populate(
    'busId',
    'busName registrationNumber ownershipVerificationStatus',
  );

  if (!trip || trip.status !== 'ACTIVE') {
    tracking.status = 'BUS_TRIP_ENDED';
    tracking.trackingEndedAt = trip?.endedAt || new Date();
    await tracking.save();
    return null;
  }

  if (trip.trackingStatus !== 'UNAVAILABLE' && tracking.status === 'TRACKING_UNAVAILABLE') {
    tracking.status = 'TRACKING';
    await tracking.save();
  }

  const match = evaluateTripMatch(
    trip,
    { lat: tracking.pickupLocation.coordinates[1], lng: tracking.pickupLocation.coordinates[0] },
    { lat: tracking.destination.coordinates[1], lng: tracking.destination.coordinates[0] },
  );

  return { tracking, trip, match };
}

export async function stopPassengerTracking(trackingId, passengerId) {
  const tracking = await PassengerTrackingHistory.findById(trackingId);
  if (!tracking) {
    throw new AppError('Tracking session not found', 404, 'TRACKING_NOT_FOUND');
  }
  if (tracking.passengerId.toString() !== passengerId) {
    throw new AppError('You are not authorized to stop this tracking session', 403, 'FORBIDDEN');
  }

  if (tracking.status === 'TRACKING') {
    tracking.status = 'STOPPED';
    tracking.trackingEndedAt = new Date();
    await tracking.save();
  }
  return tracking;
}

export async function getPassengerHistory(passengerId, { page = 1, limit = 10 } = {}) {
  const skip = (page - 1) * limit;
  const [records, total] = await Promise.all([
    PassengerTrackingHistory.find({ passengerId })
      .populate('busId', 'busName registrationNumber')
      .populate('tripId', 'status trackingStatus confirmedRouteSnapshot.routeName startedAt endedAt')
      .sort({ trackingStartedAt: -1 })
      .skip(skip)
      .limit(limit),
    PassengerTrackingHistory.countDocuments({ passengerId }),
  ]);

  return {
    records,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPassengerHistoryById(trackingId, passengerId) {
  const record = await PassengerTrackingHistory.findById(trackingId)
    .populate('busId', 'busName registrationNumber')
    .populate('tripId', 'status trackingStatus confirmedRouteSnapshot.startLocation confirmedRouteSnapshot.destination confirmedRouteSnapshot.stops confirmedRouteSnapshot.geometry confirmedRouteSnapshot.distanceMeters confirmedRouteSnapshot.pickupPolicy latestLocation lastUpdatedAt routeProgress routeDeviationStatus');

  if (!record) {
    throw new AppError('Tracking history record not found', 404, 'TRACKING_NOT_FOUND');
  }
  if (record.passengerId.toString() !== passengerId) {
    throw new AppError('You are not authorized to view this record', 403, 'FORBIDDEN');
  }

  // Never expose driver location if trip has ended
  const obj = record.toObject();
  if (obj.tripId && obj.tripId.status !== 'ACTIVE') {
    delete obj.tripId.latestLocation;
  }
  return obj;
}

export async function deletePassengerHistory(trackingId, passengerId) {
  const record = await PassengerTrackingHistory.findById(trackingId);
  if (!record) {
    throw new AppError('Tracking history record not found', 404, 'TRACKING_NOT_FOUND');
  }
  if (record.passengerId.toString() !== passengerId) {
    throw new AppError('You are not authorized to delete this record', 403, 'FORBIDDEN');
  }
  if (record.status === 'TRACKING') {
    throw new AppError('Stop active tracking before deleting this record', 409, 'TRACKING_ACTIVE');
  }
  await record.deleteOne();
}
