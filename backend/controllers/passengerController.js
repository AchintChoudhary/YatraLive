import { sendSuccess } from '../utils/apiResponse.js';
import * as routeMatchingService from '../services/routeMatchingService.js';
import * as trackingService from '../services/trackingService.js';

export async function searchBuses(req, res, next) {
  try {
    const { pickup, destination, searchRadiusMeters } = req.body;
    const buses = await routeMatchingService.searchAvailableBuses({
      pickup,
      destination,
      searchRadiusMeters,
    });
    return sendSuccess(res, {
      message: buses.length > 0 ? 'Available buses found' : 'No matching active buses found',
      data: {
        count: buses.length,
        buses,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function startTracking(req, res, next) {
  try {
    const result = await trackingService.startPassengerTracking({
      passengerId: req.auth.userId,
      tripId: req.body.tripId,
      pickupLocation: req.body.pickupLocation,
      destination: req.body.destination,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Live tracking started',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getActiveTracking(req, res, next) {
  try {
    const active = await trackingService.getActiveTracking(req.auth.userId);
    return sendSuccess(res, {
      message: active ? 'Active tracking retrieved' : 'No active tracking session',
      data: { active },
    });
  } catch (err) {
    return next(err);
  }
}

export async function stopTracking(req, res, next) {
  try {
    const tracking = await trackingService.stopPassengerTracking(req.params.id, req.auth.userId);
    return sendSuccess(res, {
      message: 'Tracking stopped',
      data: { tracking },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getHistory(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const data = await trackingService.getPassengerHistory(req.auth.userId, { page, limit });
    return sendSuccess(res, {
      message: 'Tracking history retrieved',
      data,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getHistoryById(req, res, next) {
  try {
    const record = await trackingService.getPassengerHistoryById(req.params.id, req.auth.userId);
    return sendSuccess(res, {
      message: 'Tracking record retrieved',
      data: { record },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteHistory(req, res, next) {
  try {
    await trackingService.deletePassengerHistory(req.params.id, req.auth.userId);
    return sendSuccess(res, {
      message: 'Tracking history deleted',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}
