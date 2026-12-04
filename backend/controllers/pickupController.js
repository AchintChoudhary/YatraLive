import { sendSuccess } from '../utils/apiResponse.js';
import * as pickupService from '../services/pickupService.js';

export async function createPickupRequest(req, res, next) {
  try {
    const request = await pickupService.createPickupRequest({
      passengerId: req.auth.userId,
      tripId: req.body.tripId,
      pickupLocation: req.body.pickupLocation,
      destination: req.body.destination,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${request.driverId.toString()}`).emit('pickup:requested', {
        request,
      });
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Pickup request sent to driver',
      data: { request },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyRequests(req, res, next) {
  try {
    const requests = await pickupService.getMyPickupRequests(req.user);
    return sendSuccess(res, {
      message: 'Pickup requests retrieved',
      data: { requests },
    });
  } catch (err) {
    return next(err);
  }
}

export async function respondToRequest(req, res, next) {
  try {
    const request = await pickupService.respondToPickupRequest({
      requestId: req.params.id,
      driverId: req.auth.userId,
      status: req.body.status,
      driverNote: req.body.driverNote,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${request.passengerId.toString()}`).emit('pickup:responded', {
        requestId: request._id.toString(),
        tripId: request.tripId.toString(),
        status: request.status,
        driverNote: request.driverNote,
        respondedAt: request.respondedAt,
      });
    }

    return sendSuccess(res, {
      message: `Pickup request ${request.status.toLowerCase()}`,
      data: { request },
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelRequest(req, res, next) {
  try {
    const request = await pickupService.cancelPickupRequest({
      requestId: req.params.id,
      passengerId: req.auth.userId,
    });
    return sendSuccess(res, {
      message: 'Pickup request cancelled',
      data: { request },
    });
  } catch (err) {
    return next(err);
  }
}
