const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Great-circle distance between two WGS84 coordinates in meters.
 */
export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Initial compass bearing from point 1 to point 2 in degrees [0, 360).
 */
export function bearingDegrees(lat1, lng1, lat2, lng2) {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLambda = toRadians(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Smallest angular difference between two bearings in degrees [0, 180].
 */
export function angularDifferenceDegrees(a, b) {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Flatten GeoJSON LineString or MultiLineString into ordered coordinate lines [[lng, lat], ...].
 */
export function extractCoordinateLines(geometry) {
  if (!geometry || !geometry.type || !Array.isArray(geometry.coordinates)) {
    return [];
  }
  if (geometry.type === 'LineString') {
    return [geometry.coordinates];
  }
  if (geometry.type === 'MultiLineString') {
    return geometry.coordinates;
  }
  return [];
}

/**
 * Build ordered route segments and cumulative distances (in meters) from GeoJSON geometry.
 * Stores coordinates as [lng, lat] in segments to match GeoJSON convention.
 */
export function buildRouteSegmentsAndCumulativeDistances(geometry) {
  const lines = extractCoordinateLines(geometry);
  const routeSegments = [];
  const cumulativeDistances = [0];
  let totalDistanceMeters = 0;

  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const start = line[i];
      const end = line[i + 1];
      if (!Array.isArray(start) || !Array.isArray(end) || start.length < 2 || end.length < 2) {
        continue;
      }
      const [startLng, startLat] = start;
      const [endLng, endLat] = end;
      const segmentLength = haversineDistanceMeters(startLat, startLng, endLat, endLng);
      if (segmentLength <= 0.01) {
        continue;
      }
      const bearing = bearingDegrees(startLat, startLng, endLat, endLng);
      routeSegments.push({
        index: routeSegments.length,
        start: [startLng, startLat],
        end: [endLng, endLat],
        lengthMeters: segmentLength,
        startDistanceMeters: totalDistanceMeters,
        endDistanceMeters: totalDistanceMeters + segmentLength,
        bearing,
      });
      totalDistanceMeters += segmentLength;
      cumulativeDistances.push(totalDistanceMeters);
    }
  }

  return {
    routeSegments,
    cumulativeDistances,
    totalDistanceMeters,
  };
}

/**
 * Project a point { lat, lng } onto a single route segment using local equirectangular approximation.
 */
function projectOntoSegment(point, segment) {
  const [lng1, lat1] = segment.start;
  const [lng2, lat2] = segment.end;
  const meanLatRad = toRadians((lat1 + lat2 + point.lat) / 3);
  const metersPerDegLat = 111132.92;
  const metersPerDegLng = 111412.84 * Math.cos(meanLatRad);

  const ax = 0;
  const ay = 0;
  const bx = (lng2 - lng1) * metersPerDegLng;
  const by = (lat2 - lat1) * metersPerDegLat;
  const px = (point.lng - lng1) * metersPerDegLng;
  const py = (point.lat - lat1) * metersPerDegLat;

  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;
  let t = 0;
  if (abLenSq > 0) {
    t = Math.max(0, Math.min(1, (px * abx + py * aby) / abLenSq));
  }

  const projX = ax + t * abx;
  const projY = ay + t * aby;
  const dx = px - projX;
  const dy = py - projY;
  const distanceFromSegmentMeters = Math.sqrt(dx * dx + dy * dy);

  const projectedLng = lng1 + t * (lng2 - lng1);
  const projectedLat = lat1 + t * (lat2 - lat1);
  const progressMeters = segment.startDistanceMeters + t * segment.lengthMeters;

  return {
    segmentIndex: segment.index,
    t,
    distanceFromRouteMeters: distanceFromSegmentMeters,
    progressMeters,
    projectedPoint: { lat: projectedLat, lng: projectedLng },
    segmentBearing: segment.bearing,
  };
}

/**
 * Project a point onto the route segments.
 * When preferredSegmentIndex or minProgressMeters is supplied (for route loops / self-intersections),
 * prefers forward-consistent matches within a continuity window before falling back to global minimum.
 */
export function projectPointOntoRoute(
  point,
  routeSegments,
  totalDistanceMeters,
  {
    preferredSegmentIndex = null,
    minProgressMeters = null,
    maxContinuityJumpMeters = 1500,
    headingDegrees = null,
  } = {},
) {
  if (!routeSegments || routeSegments.length === 0) {
    return null;
  }

  let bestGlobal = null;
  let bestContinuous = null;
  const candidates = [];

  for (const segment of routeSegments) {
    const proj = projectOntoSegment(point, segment);
    const total = totalDistanceMeters > 0 ? totalDistanceMeters : 1;
    proj.progressRatio = Math.min(1, Math.max(0, proj.progressMeters / total));
    candidates.push(proj);

    // Score includes heading alignment if available (helps disambiguate parallel/opposite lanes)
    let score = proj.distanceFromRouteMeters;
    if (typeof headingDegrees === 'number' && !Number.isNaN(headingDegrees)) {
      const angleDiff = angularDifferenceDegrees(headingDegrees, proj.segmentBearing);
      if (angleDiff > 110) {
        score += 200; // penalize opposite-direction segments
      }
    }
    proj.score = score;

    if (!bestGlobal || proj.score < bestGlobal.score) {
      bestGlobal = proj;
    }

    if (preferredSegmentIndex !== null && preferredSegmentIndex !== undefined) {
      const segDiff = segment.index - preferredSegmentIndex;
      const forwardOk = minProgressMeters === null || proj.progressMeters >= minProgressMeters - 100;
      if (segDiff >= -2 && forwardOk) {
        const prevSeg = routeSegments[preferredSegmentIndex];
        const refProgress = prevSeg ? prevSeg.startDistanceMeters : 0;
        if (Math.abs(proj.progressMeters - refProgress) <= maxContinuityJumpMeters) {
          if (!bestContinuous || proj.score < bestContinuous.score) {
            bestContinuous = proj;
          }
        }
      }
    }
  }

  // Use continuous match if it is reasonably close to the route
  if (bestContinuous && bestGlobal && bestContinuous.distanceFromRouteMeters <= bestGlobal.distanceFromRouteMeters + 60) {
    return { ...bestContinuous, candidates };
  }

  return { ...bestGlobal, candidates };
}

/**
 * Find all candidate projections of a point within maxDistanceMeters of the route
 * (used for route loops / self-intersections where a point may appear at multiple progresses).
 */
export function findRouteProjectionsWithinDistance(point, routeSegments, totalDistanceMeters, maxDistanceMeters = 500) {
  if (!routeSegments || routeSegments.length === 0) return [];
  const total = totalDistanceMeters > 0 ? totalDistanceMeters : 1;
  const matches = [];

  for (const segment of routeSegments) {
    const proj = projectOntoSegment(point, segment);
    if (proj.distanceFromRouteMeters <= maxDistanceMeters) {
      proj.progressRatio = Math.min(1, Math.max(0, proj.progressMeters / total));
      matches.push(proj);
    }
  }

  // Group adjacent segments into local minima so loops produce distinct progress candidates
  matches.sort((a, b) => a.segmentIndex - b.segmentIndex);
  const clusters = [];
  for (const m of matches) {
    const last = clusters[clusters.length - 1];
    if (!last || m.segmentIndex - last.segmentIndex > 5) {
      clusters.push(m);
    } else if (m.distanceFromRouteMeters < last.distanceFromRouteMeters) {
      clusters[clusters.length - 1] = m;
    }
  }
  return clusters;
}

export function isValidCoordinate(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}
