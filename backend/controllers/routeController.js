import Route from '../models/Route.js';
import Trip from '../models/Trip.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import * as geoapifyService from '../services/geoapifyService.js';
import {
  buildRouteSegmentsAndCumulativeDistances,
  projectPointOntoRoute,
} from '../utils/geoMath.js';

function enrichApprovedPickupPoints(points, routeSegments, totalDistanceMeters) {
  return (points || []).map((pt) => {
    const [lng, lat] = pt.coordinates;
    const proj = projectPointOntoRoute({ lat, lng }, routeSegments, totalDistanceMeters);
    return {
      ...pt,
      segmentIndex: proj ? proj.segmentIndex : 0,
      progressMeters: proj ? proj.progressMeters : 0,
    };
  });
}

export async function previewRoute(req, res, next) {
  try {
    const { startLocation, destination, waypoints = [] } = req.body;
    const orderedPoints = [
      { lng: startLocation.coordinates[0], lat: startLocation.coordinates[1] },
      ...[...waypoints]
        .sort((a, b) => a.order - b.order)
        .map((wp) => ({ lng: wp.coordinates[0], lat: wp.coordinates[1] })),
      { lng: destination.coordinates[0], lat: destination.coordinates[1] },
    ];

    const routes = await geoapifyService.calculateRoute(orderedPoints, {
      mode: 'drive',
      alternatives: waypoints.length === 0,
    });

    return sendSuccess(res, {
      message: 'Route preview generated',
      data: {
        routes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createRoute(req, res, next) {
  try {
    const payload = req.body;
    const { routeSegments, cumulativeDistances, totalDistanceMeters } =
      buildRouteSegmentsAndCumulativeDistances(payload.geometry);

    if (routeSegments.length === 0 || totalDistanceMeters <= 0) {
      throw new AppError('Route geometry must contain valid road segments', 400, 'INVALID_ROUTE_GEOMETRY');
    }

    const distanceMeters = payload.distanceMeters || Math.round(totalDistanceMeters);
    const orderedStops = [...(payload.stops || [])].sort((a, b) => a.order - b.order);
    const enrichedApprovedPoints = enrichApprovedPickupPoints(
      payload.approvedPickupPoints,
      routeSegments,
      totalDistanceMeters,
    );

    const routeName =
      payload.routeName || `${payload.startLocation.name} to ${payload.destination.name}`;

    const route = await Route.create({
      driverId: req.auth.userId,
      routeName,
      startLocation: payload.startLocation,
      destination: payload.destination,
      waypoints: [...(payload.waypoints || [])].sort((a, b) => a.order - b.order),
      stops: orderedStops,
      geometry: payload.geometry,
      routeSegments,
      cumulativeDistances,
      distanceMeters,
      estimatedDurationSeconds: payload.estimatedDurationSeconds,
      pickupPolicy: payload.pickupPolicy,
      approvedPickupPoints: enrichedApprovedPoints,
      approvedPickupZones: payload.approvedPickupZones || [],
      isConfirmed: Boolean(payload.isConfirmed),
      confirmedAt: payload.isConfirmed ? new Date() : null,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Route created successfully',
      data: { route },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyRoutes(req, res, next) {
  try {
    const routes = await Route.find({ driverId: req.auth.userId }).sort({ updatedAt: -1 });
    return sendSuccess(res, {
      message: 'Routes retrieved',
      data: { routes },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRouteById(req, res, next) {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
    }
    if (route.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to view this route', 403, 'FORBIDDEN');
    }
    return sendSuccess(res, {
      message: 'Route retrieved',
      data: { route },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateRoute(req, res, next) {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
    }
    if (route.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to modify this route', 403, 'FORBIDDEN');
    }

    const updates = req.body;
    if (updates.geometry) {
      const { routeSegments, cumulativeDistances, totalDistanceMeters } =
        buildRouteSegmentsAndCumulativeDistances(updates.geometry);
      if (routeSegments.length === 0) {
        throw new AppError('Invalid route geometry', 400, 'INVALID_ROUTE_GEOMETRY');
      }
      route.geometry = updates.geometry;
      route.routeSegments = routeSegments;
      route.cumulativeDistances = cumulativeDistances;
      route.distanceMeters = updates.distanceMeters || Math.round(totalDistanceMeters);
    }

    if (updates.routeName !== undefined) route.routeName = updates.routeName;
    if (updates.startLocation) route.startLocation = updates.startLocation;
    if (updates.destination) route.destination = updates.destination;
    if (updates.waypoints) route.waypoints = [...updates.waypoints].sort((a, b) => a.order - b.order);
    if (updates.stops) route.stops = [...updates.stops].sort((a, b) => a.order - b.order);
    if (updates.estimatedDurationSeconds) route.estimatedDurationSeconds = updates.estimatedDurationSeconds;
    if (updates.pickupPolicy) route.pickupPolicy = updates.pickupPolicy;
    if (updates.approvedPickupZones) route.approvedPickupZones = updates.approvedPickupZones;
    if (updates.approvedPickupPoints) {
      route.approvedPickupPoints = enrichApprovedPickupPoints(
        updates.approvedPickupPoints,
        route.routeSegments,
        route.distanceMeters,
      );
    }

    if (updates.isConfirmed !== undefined) {
      route.isConfirmed = updates.isConfirmed;
      route.confirmedAt = updates.isConfirmed ? new Date() : null;
    }

    route.routeVersion += 1;
    await route.save();

    return sendSuccess(res, {
      message: 'Route updated successfully',
      data: { route },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteRoute(req, res, next) {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      throw new AppError('Route not found', 404, 'ROUTE_NOT_FOUND');
    }
    if (route.driverId.toString() !== req.auth.userId) {
      throw new AppError('You are not authorized to delete this route', 403, 'FORBIDDEN');
    }

    const activeTrip = await Trip.exists({ routeId: route._id, status: 'ACTIVE' });
    if (activeTrip) {
      throw new AppError('Cannot delete a route currently used by an active trip', 409, 'ROUTE_IN_ACTIVE_TRIP');
    }

    await route.deleteOne();
    return sendSuccess(res, {
      message: 'Route deleted successfully',
      data: {},
    });
  } catch (err) {
    return next(err);
  }
}
