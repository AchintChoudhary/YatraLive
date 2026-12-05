import Bus from '../models/Bus.js';
import Trip from '../models/Trip.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export async function createBus(req, res, next) {
  try {
    const { busName, registrationNumber } = req.body;

    // Always derive driverId from authenticated user, never from request body
    const existingDriverBus = await Bus.findOne({ driverId: req.auth.userId });
    if (existingDriverBus) {
      throw new AppError(
        'You already have a registered bus. Please edit your existing bus.',
        409,
        'DRIVER_BUS_LIMIT_REACHED',
      );
    }

    const existingReg = await Bus.findOne({ registrationNumber });
    if (existingReg) {
      throw new AppError(
        `A bus with registration number ${registrationNumber} is already registered`,
        409,
        'DUPLICATE_REGISTRATION',
      );
    }

    const bus = await Bus.create({
      driverId: req.auth.userId,
      busName,
      registrationNumber,
      ownershipVerificationStatus: 'UNVERIFIED',
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Bus registered successfully',
      data: { bus },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      if (err.keyPattern?.driverId) {
        return next(
          new AppError(
            'You already have a registered bus. Please edit your existing bus.',
            409,
            'DRIVER_BUS_LIMIT_REACHED',
          ),
        );
      }
      if (err.keyPattern?.registrationNumber) {
        return next(
          new AppError(
            'A bus with this registration number is already registered',
            409,
            'DUPLICATE_REGISTRATION',
          ),
        );
      }
    }
    return next(err);
  }
}

export async function getMyBuses(req, res, next) {
  try {
    const buses = await Bus.find({ driverId: req.auth.userId }).sort({ createdAt: -1 }).limit(1);
    return sendSuccess(res, {
      message: 'Buses retrieved',
      data: { buses },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBusById(req, res, next) {
  try {
    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      throw new AppError('Bus not found', 404, 'BUS_NOT_FOUND');
    }
    if (bus.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to view this bus', 403, 'FORBIDDEN');
    }
    return sendSuccess(res, {
      message: 'Bus retrieved',
      data: { bus },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateBus(req, res, next) {
  try {
    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      throw new AppError('Bus not found', 404, 'BUS_NOT_FOUND');
    }
    if (bus.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to modify this bus', 403, 'FORBIDDEN');
    }

    const activeTrip = await Trip.exists({ busId: bus._id, status: 'ACTIVE' });
    if (activeTrip) {
      throw new AppError(
        'Cannot modify bus details while an active trip is running on this bus',
        409,
        'BUS_IN_ACTIVE_TRIP',
      );
    }

    if (req.body.registrationNumber && req.body.registrationNumber !== bus.registrationNumber) {
      const dup = await Bus.findOne({
        registrationNumber: req.body.registrationNumber,
        _id: { $ne: bus._id },
      });
      if (dup) {
        throw new AppError(
          `Registration number ${req.body.registrationNumber} is already registered`,
          409,
          'DUPLICATE_REGISTRATION',
        );
      }
      bus.registrationNumber = req.body.registrationNumber;
      bus.ownershipVerificationStatus = 'UNVERIFIED';
    }

    if (req.body.busName) {
      bus.busName = req.body.busName;
    }

    await bus.save();
    return sendSuccess(res, {
      message: 'Bus updated successfully',
      data: { bus },
    });
  } catch (err) {
    if (err && err.code === 11000 && err.keyPattern?.registrationNumber) {
      return next(
        new AppError(
          'A bus with this registration number is already registered',
          409,
          'DUPLICATE_REGISTRATION',
        ),
      );
    }
    return next(err);
  }
}

export async function deleteBus(req, res, next) {
  return next(
    new AppError(
      'Bus deletion is disabled. Please edit your existing bus details instead.',
      403,
      'BUS_DELETION_DISABLED',
    ),
  );
}
