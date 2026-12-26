import { Router } from 'express';
import { z } from 'zod';
import * as locationController from '../controllers/locationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { geoapifyRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody, validateQuery } from '../middleware/validateMiddleware.js';

const router = Router();

const autocompleteQuerySchema = z.object({
  text: z.string().trim().min(2).max(200),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(15).optional().default(6),
});

const geocodeQuerySchema = z.object({
  text: z.string().trim().min(2).max(200),
  limit: z.coerce.number().int().min(1).max(10).optional().default(5),
});

const reverseQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const placesQuerySchema = z.object({
  categories: z.string().trim().optional().default('public_transport.bus'),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().int().min(100).max(10000).optional().default(2000),
  limit: z.coerce.number().int().min(1).max(30).optional().default(15),
});

const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const routeBodySchema = z.object({
  waypoints: z.array(pointSchema).min(2).max(25),
  mode: z.enum(['drive', 'walk']).optional().default('drive'),
  alternatives: z.boolean().optional().default(true),
});

const walkingRouteBodySchema = z.object({
  from: pointSchema,
  to: pointSchema,
});

// Public map tile proxy so Geoapify API key stays on the server
router.get('/tiles/:z/:x/:y.png', locationController.tileProxy);

router.use(geoapifyRateLimiter);

// Public passenger search location endpoints (no login required for guest tracking)
router.get('/autocomplete', validateQuery(autocompleteQuerySchema), locationController.autocomplete);
router.get('/geocode', validateQuery(geocodeQuerySchema), locationController.geocode);
router.get('/reverse', validateQuery(reverseQuerySchema), locationController.reverse);

router.use(authenticate);

router.get('/places', validateQuery(placesQuerySchema), locationController.places);
router.post('/route', validateBody(routeBodySchema), locationController.route);
router.post('/walking-route', validateBody(walkingRouteBodySchema), locationController.walkingRoute);

export default router;
