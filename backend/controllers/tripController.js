import { sendSuccess } from '../utils/apiResponse.js';
import * as tripService from '../services/tripService.js';
import * as locationService from '../services/locationService.js';

export async function startTrip(req, res, next) {
  try {
    const trip = await tripService.startTrip({
      driverId: req.auth.userId,
      busId: req.body.busId,
      routeId: req.body.routeId,
      location: req.body.location,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('trip:started', {
        tripId: trip._id.toString(),
        startLocation: trip.confirmedRouteSnapshot?.startLocation?.name,
        destination: trip.confirmedRouteSnapshot?.destination?.name,
      });
      io.emit('search:invalidate', { reason: 'TRIP_STARTED', tripId: trip._id.toString() });
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Trip started successfully',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getActiveTrip(req, res, next) {
  try {
    const trip = await tripService.getActiveTripForDriver(req.auth.userId);
    return sendSuccess(res, {
      message: trip ? 'Active trip retrieved' : 'No active trip',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTripHistory(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const data = await tripService.getDriverTripHistory(req.auth.userId, { page, limit });
    return sendSuccess(res, {
      message: 'Trip history retrieved',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getTripById(req, res, next) {
  try {
    const trip = await tripService.getTripByIdForUser(req.params.id, req.user);
    return sendSuccess(res, {
      message: 'Trip retrieved',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function stopTrip(req, res, next) {
  try {
    const trip = await tripService.stopTrip(req.params.id, req.auth.userId);
    const io = req.app.get('io');
    if (io) {
      const tripId = trip._id.toString();
      io.to(`trip:${tripId}`).emit('trip:ended', {
        tripId,
        status: trip.status,
        endedAt: trip.endedAt,
      });
      io.emit('search:invalidate', { reason: 'TRIP_ENDED', tripId });
    }

    return sendSuccess(res, {
      message: 'Trip stopped successfully',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function interruptTrip(req, res, next) {
  try {
    const trip = await tripService.interruptTrip(req.params.id, req.auth.userId, req.body.reason);
    const io = req.app.get('io');
    if (io) {
      const tripId = trip._id.toString();
      io.to(`trip:${tripId}`).emit('trip:ended', {
        tripId,
        status: trip.status,
        interruptionReason: trip.interruptionReason,
        endedAt: trip.endedAt,
      });
      io.emit('search:invalidate', { reason: 'TRIP_INTERRUPTED', tripId });
    }

    return sendSuccess(res, {
      message: 'Trip marked as interrupted',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateTripRoute(req, res, next) {
  try {
    const trip = await tripService.updateActiveTripRoute(
      req.params.id,
      req.auth.userId,
      req.body.routeId,
    );
    const io = req.app.get('io');
    if (io) {
      const tripId = trip._id.toString();
      io.to(`trip:${tripId}`).emit('trip:route:updated', {
        tripId,
        routeVersion: trip.confirmedRouteSnapshot.routeVersion,
        confirmedRouteSnapshot: trip.confirmedRouteSnapshot,
      });
      io.emit('search:invalidate', { reason: 'ROUTE_UPDATED', tripId });
    }

    return sendSuccess(res, {
      message: 'Active trip route updated',
      data: { trip },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateLocation(req, res, next) {
  try {
    const { trip, wasRestored } = await locationService.processDriverLocationUpdate({
      tripId: req.params.id,
      driverId: req.auth.userId,
      ...req.body,
    });

    const io = req.app.get('io');
    if (io) {
      const tripId = trip._id.toString();
      if (wasRestored) {
        io.to(`trip:${tripId}`).emit('tracking:restored', { tripId, trackingStatus: 'LIVE' });
        io.emit('search:invalidate', { reason: 'TRACKING_RESTORED', tripId });
      }
      io.to(`trip:${tripId}`).emit('trip:location:updated', {
        tripId,
        location: {
          lat: trip.latestLocation.coordinates[1],
          lng: trip.latestLocation.coordinates[0],
          accuracy: trip.latestLocation.accuracy,
          speed: trip.latestLocation.speed,
          heading: trip.latestLocation.heading,
          timestamp: trip.latestLocation.timestamp,
        },
        trackingStatus: trip.trackingStatus,
        lastUpdatedAt: trip.lastUpdatedAt,
        lastSequenceNumber: trip.lastSequenceNumber,
        routeProgress: trip.routeProgress,
        currentSegmentIndex: trip.currentSegmentIndex,
        routeDeviationStatus: trip.routeDeviationStatus,
      });
    }

    return sendSuccess(res, {
      message: 'Location updated',
      data: {
        trackingStatus: trip.trackingStatus,
        lastUpdatedAt: trip.lastUpdatedAt,
        lastSequenceNumber: trip.lastSequenceNumber,
        routeProgress: trip.routeProgress,
        routeDeviationStatus: trip.routeDeviationStatus,
      },
    });
  } catch (err) {
    return next(err);
  }
}
