import Trip from '../models/Trip.js';
import PickupRequest from '../models/PickupRequest.js';
import PassengerTrackingHistory from '../models/PassengerTrackingHistory.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';

export function startTrackingMonitor(io) {
  const intervalMs = 15000;

  const timer = setInterval(async () => {
    try {
      const now = Date.now();
      const delayedCutoff = new Date(now - env.GPS_DELAYED_THRESHOLD_MS);
      const unavailableCutoff = new Date(now - env.GPS_UNAVAILABLE_THRESHOLD_MS);

      // 1. LIVE -> DELAYED
      const toDelayed = await Trip.find({
        status: 'ACTIVE',
        trackingStatus: 'LIVE',
        lastUpdatedAt: { $lte: delayedCutoff, $gt: unavailableCutoff },
      }).select('_id lastUpdatedAt');

      if (toDelayed.length > 0) {
        const ids = toDelayed.map((t) => t._id);
        await Trip.updateMany(
          {
            _id: { $in: ids },
            status: 'ACTIVE',
            trackingStatus: 'LIVE',
            lastUpdatedAt: { $lte: delayedCutoff, $gt: unavailableCutoff },
          },
          { $set: { trackingStatus: 'DELAYED' } },
        );
        for (const t of toDelayed) {
          const tripId = t._id.toString();
          io.to(`trip:${tripId}`).emit('tracking:delayed', {
            tripId,
            trackingStatus: 'DELAYED',
            lastUpdatedAt: t.lastUpdatedAt,
          });
          io.emit('search:invalidate', { reason: 'TRACKING_DELAYED', tripId });
        }
      }

      // 2. LIVE/DELAYED -> UNAVAILABLE (atomic guard prevents overwriting newly restored LIVE trips)
      const toUnavailable = await Trip.find({
        status: 'ACTIVE',
        trackingStatus: { $in: ['LIVE', 'DELAYED'] },
        lastUpdatedAt: { $lte: unavailableCutoff },
      }).select('_id lastUpdatedAt');

      if (toUnavailable.length > 0) {
        const ids = toUnavailable.map((t) => t._id);
        const updateRes = await Trip.updateMany(
          {
            _id: { $in: ids },
            status: 'ACTIVE',
            lastUpdatedAt: { $lte: unavailableCutoff },
          },
          { $set: { trackingStatus: 'UNAVAILABLE' } },
        );
        if (updateRes.modifiedCount > 0) {
          await PassengerTrackingHistory.updateMany(
            { tripId: { $in: ids }, status: 'TRACKING' },
            { $set: { status: 'TRACKING_UNAVAILABLE' } },
          );
          for (const t of toUnavailable) {
            const tripId = t._id.toString();
            io.to(`trip:${tripId}`).emit('tracking:unavailable', {
              tripId,
              trackingStatus: 'UNAVAILABLE',
              lastUpdatedAt: t.lastUpdatedAt,
            });
            io.emit('search:invalidate', { reason: 'TRACKING_UNAVAILABLE', tripId });
          }
        }
      }

      // 3. Expire stale pending pickup requests
      await PickupRequest.updateMany(
        { status: 'PENDING', expiresAt: { $lte: new Date(now) } },
        { $set: { status: 'EXPIRED', respondedAt: new Date(now) } },
      );
    } catch (err) {
      logger.error({ err: err.message }, 'Error in trackingMonitor job');
    }
  }, intervalMs);

  timer.unref();
  return timer;
}
