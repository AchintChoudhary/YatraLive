import { z } from 'zod';
import Trip from '../models/Trip.js';
import * as locationService from '../services/locationService.js';
import logger from '../utils/logger.js';

const subscribeSchema = z.object({
  tripId: z.string().min(1),
});

const driverLocationSchema = z.object({
  tripId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).nullable().optional(),
  speed: z.number().min(0).nullable().optional(),
  heading: z.number().min(0).max(360).nullable().optional(),
  timestamp: z.union([z.string(), z.number()]).optional(),
  sequenceNumber: z.number().int().min(1),
});

export function registerTripHandlers(io, socket) {
  socket.on('trip:subscribe', async (payload, ack) => {
    try {
      const parsed = subscribeSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === 'function') ack({ success: false, message: 'Invalid tripId' });
        return;
      }

      const trip = await Trip.findById(parsed.data.tripId).select(
        'driverId status trackingStatus lastUpdatedAt lastSequenceNumber latestLocation routeProgress routeDeviationStatus',
      );
      if (!trip) {
        if (typeof ack === 'function') ack({ success: false, message: 'Trip not found' });
        return;
      }

      // Drivers can only subscribe to their own trips; guests & passengers can only subscribe to ACTIVE trips
      if (socket.user?.role === 'DRIVER' && trip.driverId.toString() !== socket.user.userId) {
        if (typeof ack === 'function') ack({ success: false, message: 'Forbidden' });
        return;
      }
      if ((!socket.user || socket.user.role === 'PASSENGER') && trip.status !== 'ACTIVE') {
        if (typeof ack === 'function') ack({ success: false, message: 'Trip is no longer active' });
        return;
      }

      const room = `trip:${trip._id.toString()}`;
      await socket.join(room);

      if (typeof ack === 'function') {
        ack({
          success: true,
          tripState: {
            tripId: trip._id.toString(),
            status: trip.status,
            trackingStatus: trip.trackingStatus,
            lastUpdatedAt: trip.lastUpdatedAt,
            lastSequenceNumber: trip.lastSequenceNumber,
            routeProgress: trip.routeProgress,
            routeDeviationStatus: trip.routeDeviationStatus,
            location:
              trip.latestLocation?.coordinates?.length === 2
                ? {
                    lat: trip.latestLocation.coordinates[1],
                    lng: trip.latestLocation.coordinates[0],
                    accuracy: trip.latestLocation.accuracy,
                    speed: trip.latestLocation.speed,
                    heading: trip.latestLocation.heading,
                    timestamp: trip.latestLocation.timestamp,
                  }
                : null,
          },
        });
      }
    } catch (err) {
      logger.warn({ err: err.message }, 'trip:subscribe error');
      if (typeof ack === 'function') ack({ success: false, message: 'Failed to subscribe' });
    }
  });

  socket.on('trip:unsubscribe', async (payload) => {
    const parsed = subscribeSchema.safeParse(payload);
    if (parsed.success) {
      await socket.leave(`trip:${parsed.data.tripId}`);
    }
  });

  socket.on('trip:sync', async (payload, ack) => {
    try {
      const parsed = subscribeSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === 'function') ack({ success: false, message: 'Invalid tripId' });
        return;
      }
      const trip = await Trip.findById(parsed.data.tripId)
        .populate('busId', 'busName registrationNumber')
        .select('-confirmedRouteSnapshot.routeSegments -confirmedRouteSnapshot.cumulativeDistances');

      if (!trip) {
        if (typeof ack === 'function') ack({ success: false, message: 'Trip not found' });
        return;
      }

      const room = `trip:${trip._id.toString()}`;
      if (trip.status === 'ACTIVE') {
        await socket.join(room);
      }

      if (typeof ack === 'function') {
        ack({
          success: true,
          trip: {
            id: trip._id.toString(),
            status: trip.status,
            trackingStatus: trip.trackingStatus,
            lastUpdatedAt: trip.lastUpdatedAt,
            routeProgress: trip.routeProgress,
            routeDeviationStatus: trip.routeDeviationStatus,
            interruptionReason: trip.interruptionReason,
            location:
              trip.status === 'ACTIVE' && trip.latestLocation?.coordinates?.length === 2
                ? {
                    lat: trip.latestLocation.coordinates[1],
                    lng: trip.latestLocation.coordinates[0],
                    accuracy: trip.latestLocation.accuracy,
                    speed: trip.latestLocation.speed,
                    heading: trip.latestLocation.heading,
                    timestamp: trip.latestLocation.timestamp,
                  }
                : null,
          },
        });
      }
    } catch (err) {
      logger.warn({ err: err.message }, 'trip:sync error');
      if (typeof ack === 'function') ack({ success: false, message: 'Sync failed' });
    }
  });

  socket.on('driver:location:update', async (payload, ack) => {
    try {
      if (!socket.user || socket.user.role !== 'DRIVER') {
        if (typeof ack === 'function') ack({ success: false, code: 'FORBIDDEN', message: 'Only drivers can send GPS updates' });
        return;
      }

      const parsed = driverLocationSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === 'function') ack({ success: false, code: 'VALIDATION_ERROR', message: 'Invalid location payload' });
        return;
      }

      const { trip, wasRestored } = await locationService.processDriverLocationUpdate({
        ...parsed.data,
        driverId: socket.user.userId,
      });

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

      if (typeof ack === 'function') {
        ack({
          success: true,
          lastSequenceNumber: trip.lastSequenceNumber,
          trackingStatus: trip.trackingStatus,
          routeDeviationStatus: trip.routeDeviationStatus,
        });
      }
    } catch (err) {
      if (typeof ack === 'function') {
        ack({
          success: false,
          code: err.code || 'LOCATION_UPDATE_FAILED',
          message: err.message,
        });
      }
    }
  });
}
