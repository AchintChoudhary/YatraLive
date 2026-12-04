import { Router } from 'express';
import { z } from 'zod';
import * as pickupController from '../controllers/pickupController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';

const router = Router();

const createPickupSchema = z.object({
  tripId: z.string().min(1),
  pickupLocation: z.object({
    name: z.string().trim().min(1).max(200),
    address: z.string().trim().max(400).optional().default(''),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
    note: z.string().trim().max(250).optional().default(''),
  }),
  destination: z
    .object({
      name: z.string().trim().min(1).max(200),
      address: z.string().trim().max(400).optional().default(''),
      coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
    })
    .optional(),
});

const respondPickupSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'DECLINED']),
  driverNote: z.string().trim().max(250).optional().default(''),
});

router.use(authenticate);

router.post('/', requireRole('PASSENGER'), validateBody(createPickupSchema), pickupController.createPickupRequest);
router.get('/my-requests', pickupController.getMyRequests);
router.patch('/:id/respond', requireRole('DRIVER'), validateBody(respondPickupSchema), pickupController.respondToRequest);
router.patch('/:id/cancel', requireRole('PASSENGER'), pickupController.cancelRequest);

export default router;
