import axios from 'axios';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/apiResponse.js';

const GEOAPIFY_BASE_URL = 'https://api.geoapify.com/v1';
const REQUEST_TIMEOUT_MS = 8000;
const MAX_CACHE_ENTRIES = 500;

class BoundedTtlCache {
  constructor(maxEntries = MAX_CACHE_ENTRIES) {
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value, ttlMs) {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }
}

const cache = new BoundedTtlCache();
const usageStats = {
  requests: 0,
  cacheHits: 0,
  errors: 0,
};

function requireApiKey() {
  if (!env.GEOAPIFY_API_KEY || env.GEOAPIFY_API_KEY === 'YOUR_GEOAPIFY_API_KEY') {
    throw new AppError(
      'Geoapify API key is not configured on the server',
      503,
      'GEOAPIFY_NOT_CONFIGURED',
    );
  }
  return env.GEOAPIFY_API_KEY;
}

function mapGeoapifyError(err) {
  const status = err.response?.status;
  if (status === 400) {
    return new AppError('Invalid location or routing parameters', 400, 'GEOAPIFY_BAD_REQUEST');
  }
  if (status === 401 || status === 403) {
    return new AppError('Location provider authentication or quota error', 503, 'GEOAPIFY_AUTH_ERROR');
  }
  if (status === 429) {
    return new AppError('Location service quota temporarily exceeded. Please retry shortly.', 429, 'GEOAPIFY_RATE_LIMIT');
  }
  if (status === 503 || err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
    return new AppError('Location service temporarily unavailable. Please retry.', 503, 'GEOAPIFY_UNAVAILABLE');
  }
  return new AppError('Failed to fetch location data from provider', 502, 'GEOAPIFY_ERROR');
}

async function requestWithRetry(config, retries = 1) {
  usageStats.requests += 1;
  try {
    return await axios({
      ...config,
      timeout: REQUEST_TIMEOUT_MS,
    });
  } catch (err) {
    const status = err.response?.status;
    const isTransient = !status || status >= 500 || err.code === 'ECONNABORTED';
    if (retries > 0 && isTransient) {
      return requestWithRetry(config, retries - 1);
    }
    usageStats.errors += 1;
    logger.warn({ status, code: err.code, url: config.url }, 'Geoapify API request failed');
    throw mapGeoapifyError(err);
  }
}

export async function autocomplete(text, { lat, lng, limit = 6 } = {}) {
  const apiKey = requireApiKey();
  const normalizedText = String(text || '').trim();
  if (normalizedText.length < 2) {
    return [];
  }

  const cacheKey = `ac:${normalizedText.toLowerCase()}:${lat || ''}:${lng || ''}:${limit}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return cached;
  }

  const params = {
    text: normalizedText,
    limit,
    filter: 'countrycode:in',
    format: 'json',
    apiKey,
  };
  if (typeof lat === 'number' && typeof lng === 'number') {
    params.bias = `proximity:${lng},${lat}`;
  }

  const res = await requestWithRetry({
    method: 'GET',
    url: `${GEOAPIFY_BASE_URL}/geocode/autocomplete`,
    params,
  });

  const results = (res.data?.results || []).map((item) => ({
    placeId: item.place_id || '',
    name: item.name || item.address_line1 || item.formatted,
    address: item.formatted || item.address_line2 || '',
    city: item.city || item.town || item.village || '',
    state: item.state || '',
    lat: item.lat,
    lng: item.lon,
  }));

  cache.set(cacheKey, results, 60 * 1000);
  return results;
}

export async function geocode(text, { limit = 5 } = {}) {
  const apiKey = requireApiKey();
  const normalizedText = String(text || '').trim();
  if (!normalizedText) {
    throw new AppError('Search query is required', 400, 'VALIDATION_ERROR');
  }

  const cacheKey = `geo:${normalizedText.toLowerCase()}:${limit}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return cached;
  }

  const res = await requestWithRetry({
    method: 'GET',
    url: `${GEOAPIFY_BASE_URL}/geocode/search`,
    params: {
      text: normalizedText,
      limit,
      filter: 'countrycode:in',
      format: 'json',
      apiKey,
    },
  });

  const results = (res.data?.results || []).map((item) => ({
    placeId: item.place_id || '',
    name: item.name || item.address_line1 || item.formatted,
    address: item.formatted || '',
    lat: item.lat,
    lng: item.lon,
  }));

  cache.set(cacheKey, results, 10 * 60 * 1000);
  return results;
}

export async function reverseGeocode(lat, lng) {
  const apiKey = requireApiKey();
  const roundedLat = Number(lat).toFixed(5);
  const roundedLng = Number(lng).toFixed(5);
  const cacheKey = `rev:${roundedLat}:${roundedLng}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return cached;
  }

  const res = await requestWithRetry({
    method: 'GET',
    url: `${GEOAPIFY_BASE_URL}/geocode/reverse`,
    params: {
      lat,
      lon: lng,
      format: 'json',
      apiKey,
    },
  });

  const first = res.data?.results?.[0];
  const result = first
    ? {
        name: first.name || first.street || first.suburb || first.city || first.formatted,
        address: first.formatted || '',
        lat: first.lat ?? lat,
        lng: first.lon ?? lng,
      }
    : {
        name: `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`,
        address: 'Coordinates selected on map',
        lat,
        lng,
      };

  cache.set(cacheKey, result, 10 * 60 * 1000);
  return result;
}

export async function searchPlaces({ categories = 'public_transport.bus', lat, lng, radiusMeters = 2000, limit = 15 }) {
  const apiKey = requireApiKey();
  const cacheKey = `places:${categories}:${Number(lat).toFixed(4)}:${Number(lng).toFixed(4)}:${radiusMeters}:${limit}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return cached;
  }

  const res = await requestWithRetry({
    method: 'GET',
    url: 'https://api.geoapify.com/v2/places',
    params: {
      categories,
      filter: `circle:${lng},${lat},${radiusMeters}`,
      bias: `proximity:${lng},${lat}`,
      limit,
      apiKey,
    },
  });

  const places = (res.data?.features || []).map((f) => ({
    placeId: f.properties?.place_id || '',
    name: f.properties?.name || f.properties?.address_line1 || 'Bus Stop',
    address: f.properties?.formatted || '',
    lat: f.geometry?.coordinates?.[1],
    lng: f.geometry?.coordinates?.[0],
    distanceMeters: f.properties?.distance || null,
  }));

  cache.set(cacheKey, places, 5 * 60 * 1000);
  return places;
}

function normalizeRouteFeature(feature, index = 0) {
  const props = feature.properties || {};
  const geometry = feature.geometry;
  if (!geometry || !['LineString', 'MultiLineString'].includes(geometry.type)) {
    return null;
  }
  return {
    routeIndex: index,
    distanceMeters: Math.round(props.distance || 0),
    durationSeconds: Math.round(props.time || 0),
    geometry,
    legs: (props.legs || []).map((leg) => ({
      distanceMeters: Math.round(leg.distance || 0),
      durationSeconds: Math.round(leg.time || 0),
    })),
  };
}

/**
 * Calculate actual road route using Geoapify Routing API.
 * waypoints: array of { lat, lng }
 */
export async function calculateRoute(waypoints, { mode = 'drive', alternatives = true } = {}) {
  const apiKey = requireApiKey();
  if (!Array.isArray(waypoints) || waypoints.length < 2) {
    throw new AppError('At least two waypoints are required for routing', 400, 'VALIDATION_ERROR');
  }

  const waypointParam = waypoints.map((wp) => `${wp.lat},${wp.lng}`).join('|');
  const cacheKey = `route:${mode}:${alternatives}:${waypointParam}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    usageStats.cacheHits += 1;
    return cached;
  }

  const params = {
    waypoints: waypointParam,
    mode,
    apiKey,
  };
  if (alternatives && waypoints.length === 2 && mode === 'drive') {
    params.details = 'instruction_details';
    params.max_alternatives = 2;
  }

  const res = await requestWithRetry({
    method: 'GET',
    url: `${GEOAPIFY_BASE_URL}/routing`,
    params,
  });

  const features = res.data?.features || [];
  const routes = features.map((f, idx) => normalizeRouteFeature(f, idx)).filter(Boolean);

  if (routes.length === 0) {
    throw new AppError('No road route found between the selected locations', 404, 'ROUTE_NOT_FOUND');
  }

  cache.set(cacheKey, routes, 15 * 60 * 1000);
  return routes;
}

export async function calculateWalkingRoute(from, to) {
  const routes = await calculateRoute([from, to], { mode: 'walk', alternatives: false });
  return routes[0];
}

export async function matchRoadTrace(points) {
  const apiKey = requireApiKey();
  if (!Array.isArray(points) || points.length < 2) {
    return null;
  }

  try {
    const res = await requestWithRetry({
      method: 'POST',
      url: `${GEOAPIFY_BASE_URL}/mapmatching`,
      params: { apiKey },
      data: {
        mode: 'drive',
        waypoints: points.map((p) => ({
          location: [p.lng, p.lat],
          timestamp: p.timestamp ? new Date(p.timestamp).toISOString() : undefined,
        })),
      },
    });
    return res.data;
  } catch (err) {
    logger.warn({ err: err.message }, 'Geoapify map matching unavailable, falling back to segment projection');
    return null;
  }
}

export async function fetchMapTile(z, x, y) {
  const apiKey = requireApiKey();
  const res = await axios.get(
    `https://maps.geoapify.com/v1/tile/osm-bright/${z}/${x}/${y}.png`,
    {
      params: { apiKey },
      responseType: 'arraybuffer',
      timeout: REQUEST_TIMEOUT_MS,
    },
  );
  return {
    buffer: res.data,
    contentType: res.headers['content-type'] || 'image/png',
  };
}

export function getUsageStats() {
  return { ...usageStats };
}
