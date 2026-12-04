import Trip from '../models/Trip.js';
import {
  findRouteProjectionsWithinDistance,
  haversineDistanceMeters,
  projectPointOntoRoute,
} from '../utils/geoMath.js';
import { calculateTripEta } from './etaService.js';

const MAX_FIXED_STOP_DISTANCE_METERS = 2500;
const MAX_FLEXIBLE_PICKUP_DISTANCE_METERS = 600;
const MAX_DESTINATION_DISTANCE_METERS = 2500;
const BUS_PASSED_TOLERANCE_METERS = 150;

function evaluateFixedStops(snapshot, pickup, destination, busProgressMeters, destProgressMeters) {
  const stops = snapshot.stops || [];
  if (stops.length === 0) {
    // Allow startLocation -> destination if no intermediate stops exist
    const startDist = haversineDistanceMeters(
      pickup.lat,
      pickup.lng,
      snapshot.startLocation.coordinates[1],
      snapshot.startLocation.coordinates[0],
    );
    if (startDist <= MAX_FIXED_STOP_DISTANCE_METERS && busProgressMeters <= BUS_PASSED_TOLERANCE_METERS) {
      return {
        eligible: true,
        type: 'FIXED_STOP',
        name: snapshot.startLocation.name,
        address: snapshot.startLocation.address || '',
        coordinates: snapshot.startLocation.coordinates,
        walkingDistanceMeters: Math.round(startDist),
        progressMeters: 0,
        requiresConfirmation: false,
        safetyNote: 'Board at route starting point',
      };
    }
    return { eligible: false };
  }

  // Check dropoff eligibility if stops define allowDropoff
  const destinationCoord = snapshot.destination.coordinates;
  const distToFinalDest = haversineDistanceMeters(
    destination.lat,
    destination.lng,
    destinationCoord[1],
    destinationCoord[0],
  );
  let dropoffEligible = distToFinalDest <= MAX_DESTINATION_DISTANCE_METERS;
  if (!dropoffEligible) {
    for (const stop of stops) {
      if (stop.allowDropoff === false) continue;
      const d = haversineDistanceMeters(destination.lat, destination.lng, stop.coordinates[1], stop.coordinates[0]);
      if (d <= MAX_DESTINATION_DISTANCE_METERS) {
        dropoffEligible = true;
        break;
      }
    }
  }
  if (!dropoffEligible) {
    return { eligible: false, reason: 'NO_ELIGIBLE_DROPOFF' };
  }

  // Find nearest eligible pickup stop ahead of the bus and before destination
  const candidates = [];
  // Include startLocation as an implicit boarding stop
  const allBoardable = [
    {
      name: snapshot.startLocation.name,
      address: snapshot.startLocation.address || '',
      coordinates: snapshot.startLocation.coordinates,
      allowPickup: true,
    },
    ...stops,
  ];

  for (const stop of allBoardable) {
    if (stop.allowPickup === false) continue;
    const stopLat = stop.coordinates[1];
    const stopLng = stop.coordinates[0];
    const walkDist = haversineDistanceMeters(pickup.lat, pickup.lng, stopLat, stopLng);
    if (walkDist > MAX_FIXED_STOP_DISTANCE_METERS) continue;

    const proj = projectPointOntoRoute(
      { lat: stopLat, lng: stopLng },
      snapshot.routeSegments || [],
      snapshot.distanceMeters || 0,
    );
    if (!proj) continue;

    if (
      proj.progressMeters >= busProgressMeters - BUS_PASSED_TOLERANCE_METERS &&
      proj.progressMeters < destProgressMeters - 50
    ) {
      candidates.push({
        eligible: true,
        type: 'FIXED_STOP',
        name: stop.name,
        address: stop.address || '',
        coordinates: stop.coordinates,
        walkingDistanceMeters: Math.round(walkDist),
        progressMeters: proj.progressMeters,
        requiresConfirmation: false,
        safetyNote: 'Designated bus stop',
      });
    }
  }

  if (candidates.length === 0) return { eligible: false };
  candidates.sort((a, b) => a.walkingDistanceMeters - b.walkingDistanceMeters);
  return candidates[0];
}

function evaluateFlexiblePickup(snapshot, pickup, pickupProj) {
  if (pickupProj.distanceFromRouteMeters > MAX_FLEXIBLE_PICKUP_DISTANCE_METERS) {
    return { eligible: false, reason: 'TOO_FAR_FROM_ROAD' };
  }

  // Check driver-approved pickup points first
  const approvedPoints = snapshot.approvedPickupPoints || [];
  let bestPoint = null;
  for (const pt of approvedPoints) {
    const walkDist = haversineDistanceMeters(
      pickup.lat,
      pickup.lng,
      pt.coordinates[1],
      pt.coordinates[0],
    );
    if (walkDist <= 500 && (!bestPoint || walkDist < bestPoint.walkingDistanceMeters)) {
      bestPoint = {
        eligible: true,
        type: 'APPROVED_PICKUP_POINT',
        name: pt.name,
        address: pt.address || '',
        coordinates: pt.coordinates,
        walkingDistanceMeters: Math.round(walkDist),
        progressMeters: pt.progressMeters || pickupProj.progressMeters,
        requiresConfirmation: pt.requiresConfirmation !== false,
        safetyNote: pt.safetyNote || 'Driver-approved pickup point',
      };
    }
  }
  if (bestPoint) return bestPoint;

  // Check approved pickup zones
  const zones = snapshot.approvedPickupZones || [];
  for (const zone of zones) {
    const dist = haversineDistanceMeters(pickup.lat, pickup.lng, zone.center[1], zone.center[0]);
    if (dist <= (zone.radiusMeters || 300)) {
      return {
        eligible: true,
        type: 'APPROVED_PICKUP_ZONE',
        name: zone.name,
        address: 'Approved flexible pickup zone',
        coordinates: [pickupProj.projectedPoint.lng, pickupProj.projectedPoint.lat],
        walkingDistanceMeters: Math.round(pickupProj.distanceFromRouteMeters),
        progressMeters: pickupProj.progressMeters,
        requiresConfirmation: zone.requiresConfirmation !== false,
        safetyNote: 'Inside approved pickup zone; wait on the safe boarding side of the road',
      };
    }
  }

  // General flexible pickup along route — always requires driver confirmation & safety caution
  return {
    eligible: true,
    type: 'FLEXIBLE_ROADSIDE',
    name: 'Nearest point along bus route',
    address: 'Roadside pickup (requires driver confirmation)',
    coordinates: [pickupProj.projectedPoint.lng, pickupProj.projectedPoint.lat],
    walkingDistanceMeters: Math.round(pickupProj.distanceFromRouteMeters),
    progressMeters: pickupProj.progressMeters,
    requiresConfirmation: true,
    safetyNote:
      'Roadside safety is not guaranteed (check for divided highways, flyovers, or restricted zones). Driver confirmation required.',
  };
}

/**
 * Evaluate whether a single trip matches a passenger's pickup and destination.
 */
export function evaluateTripMatch(trip, pickup, destination) {
  const snapshot = trip.confirmedRouteSnapshot;
  if (!snapshot || !snapshot.routeSegments || snapshot.routeSegments.length === 0) {
    return null;
  }
  if (!trip.latestLocation?.coordinates || trip.latestLocation.coordinates.length < 2) {
    return null;
  }

  const busProgressMeters = trip.routeProgress?.progressMeters ?? 0;
  const totalDistanceMeters = snapshot.distanceMeters || 0;

  // Find candidate projections for pickup and destination (handles loops & self-intersections)
  const pickupCandidates = findRouteProjectionsWithinDistance(
    pickup,
    snapshot.routeSegments,
    totalDistanceMeters,
    Math.max(MAX_FIXED_STOP_DISTANCE_METERS, MAX_FLEXIBLE_PICKUP_DISTANCE_METERS),
  );
  const destCandidates = findRouteProjectionsWithinDistance(
    destination,
    snapshot.routeSegments,
    totalDistanceMeters,
    MAX_DESTINATION_DISTANCE_METERS,
  );

  if (pickupCandidates.length === 0 || destCandidates.length === 0) {
    return null;
  }

  // Find best ordered pair: busProgress <= pickupProgress < destinationProgress
  let bestPair = null;
  for (const pCand of pickupCandidates) {
    if (pCand.progressMeters < busProgressMeters - BUS_PASSED_TOLERANCE_METERS) {
      continue; // Bus has already passed this pickup point
    }
    for (const dCand of destCandidates) {
      if (dCand.progressMeters <= pCand.progressMeters + 50) {
        continue; // Destination is before pickup (wrong direction)
      }
      const combinedDist = pCand.distanceFromRouteMeters + dCand.distanceFromRouteMeters;
      if (!bestPair || combinedDist < bestPair.combinedDist) {
        bestPair = { pickupProj: pCand, destProj: dCand, combinedDist };
      }
    }
  }

  if (!bestPair) {
    return null;
  }

  const { pickupProj, destProj } = bestPair;
  const policy = snapshot.pickupPolicy || 'FIXED_STOPS';
  let pickupEligibility = { eligible: false };

  if (policy === 'FIXED_STOPS') {
    pickupEligibility = evaluateFixedStops(
      snapshot,
      pickup,
      destination,
      busProgressMeters,
      destProj.progressMeters,
    );
  } else if (policy === 'FLEXIBLE_PICKUP') {
    pickupEligibility = evaluateFlexiblePickup(snapshot, pickup, pickupProj);
  } else if (policy === 'BOTH') {
    const fixed = evaluateFixedStops(
      snapshot,
      pickup,
      destination,
      busProgressMeters,
      destProj.progressMeters,
    );
    if (fixed.eligible && fixed.walkingDistanceMeters <= 500) {
      pickupEligibility = fixed;
    } else {
      const flex = evaluateFlexiblePickup(snapshot, pickup, pickupProj);
      pickupEligibility = flex.eligible ? flex : fixed;
    }
  }

  if (!pickupEligibility.eligible) {
    return null;
  }

  const eta = calculateTripEta({
    trip,
    pickupProgressMeters: pickupEligibility.progressMeters,
    destinationProgressMeters: destProj.progressMeters,
  });

  const busObj = trip.busId && typeof trip.busId === 'object' ? trip.busId : {};

  return {
    tripId: trip._id.toString(),
    bus: {
      id: busObj._id ? busObj._id.toString() : String(trip.busId),
      busName: busObj.busName || 'Public Bus',
      registrationNumber: busObj.registrationNumber || '',
      ownershipVerificationStatus: busObj.ownershipVerificationStatus || 'UNVERIFIED',
    },
    route: {
      routeName: snapshot.routeName,
      startLocation: snapshot.startLocation,
      destination: snapshot.destination,
      distanceMeters: snapshot.distanceMeters,
      pickupPolicy: policy,
      routeVersion: snapshot.routeVersion,
    },
    trackingStatus: trip.trackingStatus,
    routeDeviationStatus: trip.routeDeviationStatus,
    lastUpdatedAt: trip.lastUpdatedAt,
    eligiblePickup: pickupEligibility,
    remainingDistanceToPickupMeters: Math.max(
      0,
      Math.round(pickupEligibility.progressMeters - busProgressMeters),
    ),
    remainingDistanceToDestinationMeters: Math.max(
      0,
      Math.round(destProj.progressMeters - busProgressMeters),
    ),
    eta,
  };
}

export async function searchAvailableBuses({ pickup, destination }) {
  // Exclude UNAVAILABLE, COMPLETED, INTERRUPTED, EXPIRED trips
  const activeTrips = await Trip.find({
    status: 'ACTIVE',
    trackingStatus: { $in: ['LIVE', 'DELAYED'] },
  })
    .populate('busId', 'busName registrationNumber ownershipVerificationStatus')
    .sort({ lastUpdatedAt: -1 })
    .limit(200);

  const matches = [];
  for (const trip of activeTrips) {
    const match = evaluateTripMatch(trip, pickup, destination);
    if (match) {
      matches.push(match);
    }
  }

  // Sort by reliable ETA first, then by remaining distance to pickup
  matches.sort((a, b) => {
    const aEta = a.eta?.etaMinutes ?? Number.MAX_SAFE_INTEGER;
    const bEta = b.eta?.etaMinutes ?? Number.MAX_SAFE_INTEGER;
    if (aEta !== bEta) return aEta - bEta;
    return a.remainingDistanceToPickupMeters - b.remainingDistanceToPickupMeters;
  });

  return matches;
}
