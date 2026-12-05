import Trip from '../models/Trip.js';
import PickupRequest from '../models/PickupRequest.js';
import { AppError } from '../utils/apiResponse.js';
import { evaluateTripMatch } from './routeMatchingService.js';

const PICKUP_REQUEST_TTL_MS = 15 * 60 * 1000;

export async function createPickupRequest({ passengerId, tripId, pickupLocation, destination }) {
  const trip = await Trip.findById(tripId).populate('busId', 'busName registrationNumber');
  if (!trip) {
    throw new AppError('Trip not found', 404, 'TRIP_NOT_FOUND');
  }
  if (trip.status !== 'ACTIVE') {
    throw new AppError('Cannot request pickup for an inactive trip', 409, 'TRIP_NOT_ACTIVE');
  }

  const match = evaluateTripMatch(
    trip,
    { lat: pickupLocation.coordinates[1], lng: pickupLocation.coordinates[0] },
    destination?.coordinates
      ? { lat: destination.coordinates[1], lng: destination.coordinates[0] }
      : {
          lat: trip.confirmedRouteSnapshot.destination.coordinates[1],
          lng: trip.confirmedRouteSnapshot.destination.coordinates[0],
        },
  );

  if (!match || !match.canRequestPickup) {
    throw new AppError(
      match?.availabilityStatus === 'ALREADY_PASSED'
        ? 'Cannot request pickup: this bus has already passed your boarding point'
        : 'Pickup location is not eligible along this bus route',
      400,
      'INELIGIBLE_PICKUP',
    );
  }

  const existingPending = await PickupRequest.findOne({
    passengerId,
    tripId: trip._id,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  });
  if (existingPending) {
    throw new AppError('You already have a pending pickup request for this trip', 409, 'DUPLICATE_PICKUP_REQUEST');
  }

  const now = new Date();
  const request = await PickupRequest.create({
    passengerId,
    driverId: trip.driverId,
    tripId: trip._id,
    pickupLocation: {
      name: pickupLocation.name,
      address: pickupLocation.address || '',
      coordinates: pickupLocation.coordinates,
      requiresConfirmation: match.eligiblePickup.requiresConfirmation,
      note: pickupLocation.note || '',
    },
    destination: destination || undefined,
    status: 'PENDING',
    requestedAt: now,
    expiresAt: new Date(now.getTime() + PICKUP_REQUEST_TTL_MS),
  });

  await request.populate('passengerId', 'fullName');
  return request;
}

export async function getMyPickupRequests(user) {
  const filter = user.role === 'DRIVER' ? { driverId: user._id } : { passengerId: user._id };
  const requests = await PickupRequest.find(filter)
    .populate('passengerId', 'fullName')
    .populate({
      path: 'tripId',
      select: 'status busId confirmedRouteSnapshot.routeName confirmedRouteSnapshot.startLocation.name confirmedRouteSnapshot.destination.name',
      populate: { path: 'busId', select: 'busName registrationNumber' },
    })
    .sort({ requestedAt: -1 })
    .limit(50);

  return requests;
}

export async function respondToPickupRequest({ requestId, driverId, status, driverNote = '' }) {
  const request = await PickupRequest.findById(requestId);
  if (!request) {
    throw new AppError('Pickup request not found', 404, 'PICKUP_REQUEST_NOT_FOUND');
  }
  if (request.driverId.toString() !== driverId) {
    throw new AppError('You are not authorized to respond to this request', 403, 'FORBIDDEN');
  }
  if (request.status !== 'PENDING') {
    throw new AppError(`Pickup request is already ${request.status.toLowerCase()}`, 409, 'REQUEST_ALREADY_PROCESSED');
  }
  if (request.expiresAt <= new Date()) {
    request.status = 'EXPIRED';
    request.respondedAt = new Date();
    await request.save();
    throw new AppError('Pickup request has expired', 409, 'REQUEST_EXPIRED');
  }

  request.status = status;
  request.respondedAt = new Date();
  request.driverNote = driverNote;
  await request.save();

  return request;
}

export async function cancelPickupRequest({ requestId, passengerId }) {
  const request = await PickupRequest.findById(requestId);
  if (!request) {
    throw new AppError('Pickup request not found', 404, 'PICKUP_REQUEST_NOT_FOUND');
  }
  if (request.passengerId.toString() !== passengerId) {
    throw new AppError('You are not authorized to cancel this request', 403, 'FORBIDDEN');
  }
  if (request.status !== 'PENDING') {
    throw new AppError('Only pending requests can be cancelled', 409, 'REQUEST_ALREADY_PROCESSED');
  }

  request.status = 'CANCELLED';
  request.respondedAt = new Date();
  await request.save();
  return request;
}
