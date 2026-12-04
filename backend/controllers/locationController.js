import { sendSuccess } from '../utils/apiResponse.js';
import * as geoapifyService from '../services/geoapifyService.js';

export async function autocomplete(req, res, next) {
  try {
    const { text, lat, lng, limit } = req.validatedQuery;
    const results = await geoapifyService.autocomplete(text, { lat, lng, limit });
    return sendSuccess(res, {
      message: 'Autocomplete results retrieved',
      data: { results },
    });
  } catch (err) {
    return next(err);
  }
}

export async function geocode(req, res, next) {
  try {
    const { text, limit } = req.validatedQuery;
    const results = await geoapifyService.geocode(text, { limit });
    return sendSuccess(res, {
      message: 'Geocoding results retrieved',
      data: { results },
    });
  } catch (err) {
    return next(err);
  }
}

export async function reverse(req, res, next) {
  try {
    const { lat, lng } = req.validatedQuery;
    const result = await geoapifyService.reverseGeocode(lat, lng);
    return sendSuccess(res, {
      message: 'Reverse geocoding completed',
      data: { result },
    });
  } catch (err) {
    return next(err);
  }
}

export async function places(req, res, next) {
  try {
    const { categories, lat, lng, radiusMeters, limit } = req.validatedQuery;
    const results = await geoapifyService.searchPlaces({ categories, lat, lng, radiusMeters, limit });
    return sendSuccess(res, {
      message: 'Places retrieved',
      data: { results },
    });
  } catch (err) {
    return next(err);
  }
}

export async function route(req, res, next) {
  try {
    const { waypoints, mode, alternatives } = req.body;
    const routes = await geoapifyService.calculateRoute(waypoints, { mode, alternatives });
    return sendSuccess(res, {
      message: 'Road routes calculated',
      data: { routes },
    });
  } catch (err) {
    return next(err);
  }
}

export async function walkingRoute(req, res, next) {
  try {
    const { from, to } = req.body;
    const routeResult = await geoapifyService.calculateWalkingRoute(from, to);
    return sendSuccess(res, {
      message: 'Walking route calculated',
      data: { route: routeResult },
    });
  } catch (err) {
    return next(err);
  }
}

export async function tileProxy(req, res, next) {
  try {
    const z = Number(req.params.z);
    const x = Number(req.params.x);
    const y = Number(req.params.y);
    if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > 22) {
      return res.status(400).end();
    }
    const tile = await geoapifyService.fetchMapTile(z, x, y);
    res.set('Content-Type', tile.contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(tile.buffer);
  } catch (err) {
    return next(err);
  }
}
