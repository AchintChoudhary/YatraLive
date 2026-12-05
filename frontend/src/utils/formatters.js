export function formatDistance(meters) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds)) return '—';
  const totalMins = Math.round(seconds / 60);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

export function formatTimestamp(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatRelativeSeconds(dateInput) {
  if (!dateInput) return 'Never';
  const diffSec = Math.max(0, Math.round((Date.now() - new Date(dateInput).getTime()) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

/**
 * Convert GeoJSON LineString or MultiLineString [lng, lat] coordinates
 * into Leaflet-compatible [lat, lng] polyline arrays.
 */
export function geoJsonToLeafletPositions(geometry) {
  if (!geometry || !geometry.type || !Array.isArray(geometry.coordinates)) {
    return [];
  }
  if (geometry.type === 'LineString') {
    return [geometry.coordinates.map(([lng, lat]) => [lat, lng])];
  }
  if (geometry.type === 'MultiLineString') {
    return geometry.coordinates.map((line) => line.map(([lng, lat]) => [lat, lng]));
  }
  return [];
}

export function pickupPolicyLabel(policy) {
  switch (policy) {
    case 'FIXED_STOPS':
      return 'Fixed Stops Only';
    case 'FLEXIBLE_PICKUP':
      return 'Flexible Pickup';
    case 'BOTH':
      return 'Fixed Stops & Flexible Pickup';
    default:
      return policy || 'Fixed Stops';
  }
}

export function formatRouteTitle(route) {
  if (!route) return 'Route';
  if (route.routeName && route.routeName.trim()) {
    return route.routeName.trim();
  }
  const start = route.startLocation?.name?.trim();
  const dest = route.destination?.name?.trim();
  if (start && dest) {
    return `${start} → ${dest}`;
  }
  return start || dest || 'Route';
}
