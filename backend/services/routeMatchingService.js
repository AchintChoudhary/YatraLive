import Trip from '../models/Trip.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import {
  findRouteProjectionsWithinDistance,
  haversineDistanceMeters,
  isValidCoordinate,
  projectPointOntoRoute,
} from '../utils/geoMath.js';
import { calculateTripEta } from './etaService.js';
import * as geoapifyService from './geoapifyService.js';

const NEARBY_SUGGESTION_THRESHOLD_METERS = 800;

function logMatchDiagnostic(reason, details = {}) {
  if (env.NODE_ENV !== 'development') return;
  logger.debug({ matchReason: reason, ...details }, `Route matching: ${reason}`);
}

function resolveBusInfo(trip) {
  const busObj = trip.busId && typeof trip.busId === 'object' ? trip.busId : {};
  const snap = trip.busSnapshot || {};
  return {
    id: busObj._id ? busObj._id.toString() : String(trip.busId),
    busName: snap.busName || busObj.busName || 'Public Bus',
    registrationNumber: snap.registrationNumber || busObj.registrationNumber || '',
    ownershipVerificationStatus: busObj.ownershipVerificationStatus || 'UNVERIFIED',
  };
}

function evaluateDropoffEligibility(snapshot, destination, destProj, maxDestDistance) {
  const stops = snapshot.stops || [];
  if (stops.length === 0) {
    return destProj.distanceFromRouteMeters <= maxDestDistance;
  }

  const destinationCoord = snapshot.destination?.coordinates;
  if (Array.isArray(destinationCoord) && destinationCoord.length === 2) {
    const distToFinalDest = haversineDistanceMeters(
      destination.lat,
      destination.lng,
      destinationCoord[1],
      destinationCoord[0],
    );
    if (distToFinalDest <= maxDestDistance) return true;
  }

  for (const stop of stops) {
    if (stop.allowDropoff === false) continue;
    const d = haversineDistanceMeters(
      destination.lat,
      destination.lng,
      stop.coordinates[1],
      stop.coordinates[0],
    );
    if (d <= maxDestDistance) {
      return true;
    }
  }

  // Also allow dropoff if destination is directly on the confirmed route corridor
  return destProj.distanceFromRouteMeters <= Math.min(1000, maxDestDistance);
}

function evaluateFixedStops(
  snapshot,
  pickup,
  destination,
  busProgressMeters,
  destProj,
  { fixedMaxDistance, maxDestDistance },
) {
  const stops = snapshot.stops || [];
  const dropoffOk = evaluateDropoffEligibility(snapshot, destination, destProj, maxDestDistance);
  if (!dropoffOk) {
    return { eligible: false, reason: 'NO_ELIGIBLE_DROPOFF' };
  }

  const allBoardable = [
    {
      name: snapshot.startLocation.name,
      address: snapshot.startLocation.address || '',
      coordinates: snapshot.startLocation.coordinates,
      allowPickup: true,
    },
    ...stops,
  ];

  const aheadCandidates = [];
  const passedCandidates = [];

  for (const stop of allBoardable) {
    if (stop.allowPickup === false) continue;
    const stopLat = stop.coordinates[1];
    const stopLng = stop.coordinates[0];
    const straightDist = haversineDistanceMeters(pickup.lat, pickup.lng, stopLat, stopLng);
    if (straightDist > fixedMaxDistance) continue;

    const proj = projectPointOntoRoute(
      { lat: stopLat, lng: stopLng },
      snapshot.routeSegments || [],
      snapshot.distanceMeters || 0,
    );
    if (!proj) continue;
    if (proj.progressMeters >= destProj.progressMeters - 50) continue;

    const candidate = {
      eligible: true,
      type: 'FIXED_STOP',
      name: stop.name,
      address: stop.address || '',
      coordinates: stop.coordinates,
      straightLineDistanceMeters: Math.round(straightDist),
      walkingDistanceMeters: null,
      walkingDurationSeconds: null,
      progressMeters: proj.progressMeters,
      requiresConfirmation: false,
      safetyNote: 'Designated bus stop',
    };

    if (proj.progressMeters >= busProgressMeters - env.BUS_PASSED_TOLERANCE_METERS) {
      aheadCandidates.push(candidate);
    } else {
      passedCandidates.push(candidate);
    }
  }

  // If no intermediate stops exist and bus has moved past startLocation, still allow boarding if passenger is near the route
  if (aheadCandidates.length > 0) {
    aheadCandidates.sort((a, b) => a.straightLineDistanceMeters - b.straightLineDistanceMeters);
    return aheadCandidates[0];
  }

  if (passedCandidates.length > 0) {
    return { eligible: false, reason: 'BUS_ALREADY_PASSED', passedStop: passedCandidates[0] };
  }

  return { eligible: false, reason: 'NO_ELIGIBLE_PICKUP_POINT' };
}

function evaluateFlexiblePickup(snapshot, pickup, pickupProj, flexMaxDistance) {
  if (pickupProj.distanceFromRouteMeters > flexMaxDistance) {
    return { eligible: false, reason: 'PICKUP_TOO_FAR_FROM_ROUTE' };
  }

  const approvedPoints = snapshot.approvedPickupPoints || [];
  let bestPoint = null;
  for (const pt of approvedPoints) {
    const straightDist = haversineDistanceMeters(
      pickup.lat,
      pickup.lng,
      pt.coordinates[1],
      pt.coordinates[0],
    );
    if (straightDist <= Math.min(1000, flexMaxDistance) && (!bestPoint || straightDist < bestPoint.straightLineDistanceMeters)) {
      bestPoint = {
        eligible: true,
        type: 'APPROVED_PICKUP_POINT',
        name: pt.name,
        address: pt.address || '',
        coordinates: pt.coordinates,
        straightLineDistanceMeters: Math.round(straightDist),
        walkingDistanceMeters: null,
        walkingDurationSeconds: null,
        progressMeters: pt.progressMeters || pickupProj.progressMeters,
        requiresConfirmation: pt.requiresConfirmation !== false,
        safetyNote: pt.safetyNote || 'Driver-approved pickup point',
      };
    }
  }
  if (bestPoint) return bestPoint;

  const zones = snapshot.approvedPickupZones || [];
  for (const zone of zones) {
    const dist = haversineDistanceMeters(pickup.lat, pickup.lng, zone.center[1], zone.center[0]);
    if (dist <= (zone.radiusMeters || 500)) {
      return {
        eligible: true,
        type: 'APPROVED_PICKUP_ZONE',
        name: zone.name,
        address: 'Approved flexible pickup zone',
        coordinates: [pickupProj.projectedPoint.lng, pickupProj.projectedPoint.lat],
        straightLineDistanceMeters: Math.round(pickupProj.distanceFromRouteMeters),
        walkingDistanceMeters: null,
        walkingDurationSeconds: null,
        progressMeters: pickupProj.progressMeters,
        requiresConfirmation: zone.requiresConfirmation !== false,
        safetyNote: 'Inside approved pickup zone; wait on the safe boarding side of the road',
      };
    }
  }

  return {
    eligible: true,
    type: 'FLEXIBLE_ROADSIDE',
    name: 'Nearest point along bus route',
    address: 'Roadside pickup (requires driver confirmation)',
    coordinates: [pickupProj.projectedPoint.lng, pickupProj.projectedPoint.lat],
    straightLineDistanceMeters: Math.round(pickupProj.distanceFromRouteMeters),
    walkingDistanceMeters: null,
    walkingDurationSeconds: null,
    progressMeters: pickupProj.progressMeters,
    requiresConfirmation: true,
    safetyNote:
      'Roadside safety is not guaranteed (check for divided highways, flyovers, or restricted zones). Driver confirmation required.',
  };
}

/**
 * Evaluate whether a single trip matches a passenger's pickup and destination,
 * separating route relevance from pickup eligibility and tracking freshness.
 */
export function evaluateTripMatch(trip, pickup, destination, options = {}) {
  if (!isValidCoordinate(pickup?.lat, pickup?.lng) || !isValidCoordinate(destination?.lat, destination?.lng)) {
    logMatchDiagnostic('INVALID_PASSENGER_COORDINATES', { tripId: trip._id?.toString() });
    return null;
  }

  const snapshot = trip.confirmedRouteSnapshot;
  if (!snapshot || !Array.isArray(snapshot.routeSegments) || snapshot.routeSegments.length === 0) {
    logMatchDiagnostic('INVALID_ROUTE_GEOMETRY', { tripId: trip._id?.toString() });
    return null;
  }

  if (!trip.latestLocation?.coordinates || trip.latestLocation.coordinates.length < 2) {
    logMatchDiagnostic('INVALID_BUS_LOCATION', { tripId: trip._id?.toString() });
    return null;
  }

  const policy = snapshot.pickupPolicy || 'FIXED_STOPS';
  const requestedRadius = options.searchRadiusMeters || null;
  const extendedMax = env.MAX_EXTENDED_SEARCH_DISTANCE_METERS;

  const fixedMaxDistance = requestedRadius || env.MAX_FIXED_STOP_DISTANCE_METERS;
  const flexMaxDistance = requestedRadius || env.MAX_FLEXIBLE_PICKUP_DISTANCE_METERS;
  const maxDestDistance = Math.max(env.MAX_DESTINATION_DISTANCE_METERS, requestedRadius || 0);

  const busProgressMeters = trip.routeProgress?.progressMeters ?? 0;
  const totalDistanceMeters = snapshot.distanceMeters || 0;

  // Search up to extendedMax so nearby boarding suggestions can still be discovered
  const discoveryMaxPickup = Math.max(fixedMaxDistance, flexMaxDistance, extendedMax);
  const pickupCandidates = findRouteProjectionsWithinDistance(
    pickup,
    snapshot.routeSegments,
    totalDistanceMeters,
    discoveryMaxPickup,
  );
  const destCandidates = findRouteProjectionsWithinDistance(
    destination,
    snapshot.routeSegments,
    totalDistanceMeters,
    maxDestDistance,
  );

  if (pickupCandidates.length === 0) {
    logMatchDiagnostic('PICKUP_TOO_FAR_FROM_ROUTE', {
      tripId: trip._id.toString(),
      discoveryMaxPickup,
    });
    return null;
  }

  if (destCandidates.length === 0) {
    logMatchDiagnostic('DESTINATION_TOO_FAR_FROM_ROUTE', {
      tripId: trip._id.toString(),
      maxDestDistance,
    });
    return null;
  }

  // Step 1: Check directional order (pickup -> destination along route)
  let bestForwardPair = null;
  let bestAheadPair = null;
  let hasReversePair = false;

  for (const pCand of pickupCandidates) {
    for (const dCand of destCandidates) {
      if (dCand.progressMeters <= pCand.progressMeters + 50) {
        if (pCand.progressMeters > dCand.progressMeters + 50) {
          hasReversePair = true;
        }
        continue;
      }
      const combinedDist = pCand.distanceFromRouteMeters + dCand.distanceFromRouteMeters;
      if (!bestForwardPair || combinedDist < bestForwardPair.combinedDist) {
        bestForwardPair = { pickupProj: pCand, destProj: dCand, combinedDist };
      }
      if (pCand.progressMeters >= busProgressMeters - env.BUS_PASSED_TOLERANCE_METERS) {
        if (!bestAheadPair || combinedDist < bestAheadPair.combinedDist) {
          bestAheadPair = { pickupProj: pCand, destProj: dCand, combinedDist };
        }
      }
    }
  }

  if (!bestForwardPair) {
    if (hasReversePair) {
      logMatchDiagnostic('WRONG_DIRECTION', { tripId: trip._id.toString() });
    }
    return null;
  }

  const chosenPair = bestAheadPair || bestForwardPair;
  const { pickupProj, destProj } = chosenPair;

  // Evaluate pickup eligibility within normal radius first, then extended radius
  const evaluateForRadius = (fixedR, flexR) => {
    if (policy === 'FIXED_STOPS') {
      return evaluateFixedStops(snapshot, pickup, destination, busProgressMeters, destProj, {
        fixedMaxDistance: fixedR,
        maxDestDistance,
      });
    }
    if (policy === 'FLEXIBLE_PICKUP') {
      return evaluateFlexiblePickup(snapshot, pickup, pickupProj, flexR);
    }
    // BOTH
    const fixed = evaluateFixedStops(snapshot, pickup, destination, busProgressMeters, destProj, {
      fixedMaxDistance: fixedR,
      maxDestDistance,
    });
    if (fixed.eligible && fixed.straightLineDistanceMeters <= 500) {
      return fixed;
    }
    const flex = evaluateFlexiblePickup(snapshot, pickup, pickupProj, flexR);
    return flex.eligible ? flex : fixed;
  };

  let pickupEligibility = evaluateForRadius(fixedMaxDistance, flexMaxDistance);
  let usedExtendedRadius = false;

  if (!pickupEligibility.eligible && pickupEligibility.reason !== 'NO_ELIGIBLE_DROPOFF') {
    const extendedEligibility = evaluateForRadius(extendedMax, extendedMax);
    if (extendedEligibility.eligible) {
      pickupEligibility = extendedEligibility;
      usedExtendedRadius = true;
    }
  }

  // If flexible pickup projected point was already passed by the bus, check if an extended stop/point ahead exists
  const busAlreadyPassedPickup =
    !bestAheadPair ||
    (pickupEligibility.eligible &&
      pickupEligibility.progressMeters < busProgressMeters - env.BUS_PASSED_TOLERANCE_METERS);

  if (busAlreadyPassedPickup && policy !== 'FIXED_STOPS') {
    const aheadStops = evaluateFixedStops(snapshot, pickup, destination, busProgressMeters, destProj, {
      fixedMaxDistance: extendedMax,
      maxDestDistance,
    });
    if (aheadStops.eligible) {
      pickupEligibility = aheadStops;
      usedExtendedRadius = true;
    }
  }

  let availabilityStatus = 'AVAILABLE';
  let availabilityReason = null;

  if (trip.trackingStatus === 'UNAVAILABLE') {
    availabilityStatus = 'TRACKING_UNAVAILABLE';
    availabilityReason = 'Live GPS updates are temporarily unavailable.';
    logMatchDiagnostic('TRACKING_UNAVAILABLE', { tripId: trip._id.toString() });
  } else if (busAlreadyPassedPickup || pickupEligibility.reason === 'BUS_ALREADY_PASSED') {
    availabilityStatus = 'ALREADY_PASSED';
    availabilityReason = 'This bus has already passed your pickup area.';
    logMatchDiagnostic('BUS_ALREADY_PASSED', {
      tripId: trip._id.toString(),
      busProgressMeters,
      pickupProgressMeters: pickupProj.progressMeters,
    });
  } else if (!pickupEligibility.eligible) {
    availabilityStatus = 'PICKUP_NOT_AVAILABLE';
    availabilityReason =
      pickupEligibility.reason === 'NO_ELIGIBLE_DROPOFF'
        ? 'No eligible drop-off point near your destination.'
        : 'No suitable boarding point found within search radius.';
    logMatchDiagnostic(pickupEligibility.reason || 'NO_ELIGIBLE_PICKUP_POINT', {
      tripId: trip._id.toString(),
      policy,
    });
  } else if (
    usedExtendedRadius ||
    (pickupEligibility.straightLineDistanceMeters ?? 0) > NEARBY_SUGGESTION_THRESHOLD_METERS
  ) {
    availabilityStatus = 'NEARBY_PICKUP';
    availabilityReason = 'Suggested boarding point near your location.';
  }

  if (trip.routeDeviationStatus === 'DEVIATED') {
    logMatchDiagnostic('ROUTE_DEVIATION', { tripId: trip._id.toString() });
  } else if (trip.trackingStatus === 'DELAYED') {
    logMatchDiagnostic('TRACKING_DELAYED', { tripId: trip._id.toString() });
  }

  const targetProgress = pickupEligibility.eligible
    ? pickupEligibility.progressMeters
    : pickupProj.progressMeters;

  const eta = calculateTripEta({
    trip,
    pickupProgressMeters: targetProgress,
    destinationProgressMeters: destProj.progressMeters,
    alreadyPassed: availabilityStatus === 'ALREADY_PASSED',
  });

  const canTrack = true;
  const canRequestPickup =
    pickupEligibility.eligible &&
    availabilityStatus !== 'ALREADY_PASSED' &&
    availabilityStatus !== 'PICKUP_NOT_AVAILABLE';

  logMatchDiagnostic('MATCH_SUCCESS', {
    tripId: trip._id.toString(),
    availabilityStatus,
    trackingStatus: trip.trackingStatus,
    busProgressMeters,
    pickupProgressMeters: targetProgress,
    destinationProgressMeters: destProj.progressMeters,
    policy,
  });

  return {
    tripId: trip._id.toString(),
    bus: resolveBusInfo(trip),
    route: {
      routeName: snapshot.routeName,
      startLocation: snapshot.startLocation,
      destination: snapshot.destination,
      distanceMeters: snapshot.distanceMeters,
      pickupPolicy: policy,
      routeVersion: snapshot.routeVersion,
    },
    availabilityStatus,
    availabilityReason,
    canTrack,
    canRequestPickup,
    trackingStatus: trip.trackingStatus,
    routeDeviationStatus: trip.routeDeviationStatus,
    lastUpdatedAt: trip.lastUpdatedAt,
    eligiblePickup: pickupEligibility.eligible
      ? pickupEligibility
      : {
          eligible: false,
          type: policy,
          name: pickupEligibility.passedStop?.name || 'No eligible pickup',
          coordinates: pickupEligibility.passedStop?.coordinates || [
            pickupProj.projectedPoint.lng,
            pickupProj.projectedPoint.lat,
          ],
          straightLineDistanceMeters: Math.round(pickupProj.distanceFromRouteMeters),
          walkingDistanceMeters: null,
          walkingDurationSeconds: null,
          progressMeters: targetProgress,
          requiresConfirmation: true,
          safetyNote: availabilityReason,
        },
    remainingDistanceToPickupMeters:
      availabilityStatus === 'ALREADY_PASSED'
        ? null
        : Math.max(0, Math.round(targetProgress - busProgressMeters)),
    remainingDistanceToDestinationMeters: Math.max(
      0,
      Math.round(destProj.progressMeters - busProgressMeters),
    ),
    eta,
  };
}

const STATUS_PRIORITY = {
  AVAILABLE: 1,
  NEARBY_PICKUP: 2,
  TRACKING_UNAVAILABLE: 3,
  ALREADY_PASSED: 4,
  PICKUP_NOT_AVAILABLE: 5,
};

export async function searchAvailableBuses({ pickup, destination, searchRadiusMeters = null }) {
  const activeTrips = await Trip.find({ status: 'ACTIVE' })
    .populate('busId', 'busName registrationNumber ownershipVerificationStatus')
    .sort({ lastUpdatedAt: -1 })
    .limit(500);

  if (activeTrips.length === 0) {
    logMatchDiagnostic('NO_ACTIVE_TRIPS');
    return [];
  }

  const matches = [];
  for (const trip of activeTrips) {
    const match = evaluateTripMatch(trip, pickup, destination, { searchRadiusMeters });
    if (match) {
      matches.push(match);
    }
  }

  matches.sort((a, b) => {
    const prioA = STATUS_PRIORITY[a.availabilityStatus] ?? 99;
    const prioB = STATUS_PRIORITY[b.availabilityStatus] ?? 99;
    if (prioA !== prioB) return prioA - prioB;

    const aEta = a.eta?.etaMinutes ?? Number.MAX_SAFE_INTEGER;
    const bEta = b.eta?.etaMinutes ?? Number.MAX_SAFE_INTEGER;
    if (aEta !== bEta) return aEta - bEta;

    const aDist = a.remainingDistanceToPickupMeters ?? Number.MAX_SAFE_INTEGER;
    const bDist = b.remainingDistanceToPickupMeters ?? Number.MAX_SAFE_INTEGER;
    return aDist - bDist;
  });

  // Calculate Geoapify walking route only for top 3 shortlisted NEARBY_PICKUP matches (when API key is configured)
  if (env.GEOAPIFY_API_KEY && env.GEOAPIFY_API_KEY !== 'YOUR_GEOAPIFY_API_KEY') {
    const nearbyShortlist = matches
      .filter(
        (m) =>
          m.availabilityStatus === 'NEARBY_PICKUP' &&
          Array.isArray(m.eligiblePickup?.coordinates) &&
          m.eligiblePickup.coordinates.length === 2,
      )
      .slice(0, 3);

    await Promise.all(
      nearbyShortlist.map(async (m) => {
        try {
          const walkRoute = await geoapifyService.calculateWalkingRoute(pickup, {
            lat: m.eligiblePickup.coordinates[1],
            lng: m.eligiblePickup.coordinates[0],
          });
          if (walkRoute) {
            m.eligiblePickup.walkingDistanceMeters = walkRoute.distanceMeters;
            m.eligiblePickup.walkingDurationSeconds = walkRoute.durationSeconds;
            if (typeof m.eta?.etaMinutes === 'number' && walkRoute.durationSeconds) {
              const walkMins = Math.ceil(walkRoute.durationSeconds / 60);
              m.eligiblePickup.reachableBeforeBus = walkMins <= m.eta.etaMinutes;
            }
          }
        } catch {
          // Non-fatal: keep walkingDistanceMeters null rather than fabricating straight-line as walking distance
        }
      }),
    );
  }

  return matches;
}
