import { Router } from 'express';
import { z } from 'zod';
import env from '../config/env.js';
import * as passengerController from '../controllers/passengerController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = Router();

const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const searchSchema = z.object({
  pickup: pointSchema,
  destination: pointSchema,
  searchRadiusMeters: z
    .number()
    .int()
    .min(500)
    .max(env.MAX_EXTENDED_SEARCH_DISTANCE_METERS)
    .optional(),
});

const startTrackingSchema = z.object({
  tripId: z.string().min(1),
  pickupLocation: z.object({
    name: z.string().trim().min(1).max(200),
    address: z.string().trim().max(400).optional().default(''),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  destination: z.object({
    name: z.string().trim().min(1).max(200),
    address: z.string().trim().max(400).optional().default(''),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
});

// Public bus search for both guests and logged-in passengers
router.post('/search', validateBody(searchSchema), passengerController.searchBuses);

router.use(authenticate, requireRole('PASSENGER'));

router.post('/tracking/start', validateBody(startTrackingSchema), passengerController.startTracking);
router.get('/tracking/active', passengerController.getActiveTracking);
router.post('/tracking/:id/stop', passengerController.stopTracking);
router.get('/history', passengerController.getHistory);
router.get('/history/:id', passengerController.getHistoryById);
router.delete('/history/:id', passengerController.deleteHistory);

export default router;
