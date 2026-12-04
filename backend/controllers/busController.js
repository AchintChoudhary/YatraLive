import Bus from '../models/Bus.js';
import Trip from '../models/Trip.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

export async function createBus(req, res, next) {
  try {
    const { busName, registrationNumber } = req.body;
    const existing = await Bus.findOne({ registrationNumber });
    if (existing) {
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
    return next(err);
  }
}

export async function getMyBuses(req, res, next) {
  try {
    const buses = await Bus.find({ driverId: req.auth.userId }).sort({ createdAt: -1 });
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
      const dup = await Bus.findOne({ registrationNumber: req.body.registrationNumber, _id: { $ne: bus._id } });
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
    return next(err);
  }
}

export async function deleteBus(req, res, next) {
  try {
    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      throw new AppError('Bus not found', 404, 'BUS_NOT_FOUND');
    }
    if (bus.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to delete this bus', 403, 'FORBIDDEN');
    }

    const activeTrip = await Trip.exists({ busId: bus._id, status: 'ACTIVE' });
    if (activeTrip) {
      throw new AppError(
        'Cannot delete a bus while an active trip is running',
        409,
        'BUS_IN_ACTIVE_TRIP',
      );
    }

    await bus.deleteOne();
    return sendSuccess(res, {
      message: 'Bus deleted successfully',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}
