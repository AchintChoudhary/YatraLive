import { Router } from 'express';
import * as tripController from '../controllers/tripController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  startTripSchema,
  interruptTripSchema,
  updateTripRouteSchema,
  locationUpdateSchema,
} from '../validators/tripValidator.js';

const router = Router();

router.use(authenticate);

router.post('/start', requireRole('DRIVER'), validateBody(startTripSchema), tripController.startTrip);
router.get('/active', requireRole('DRIVER'), tripController.getActiveTrip);
router.get('/history', requireRole('DRIVER'), tripController.getTripHistory);
router.get('/:id', tripController.getTripById);
router.post('/:id/stop', requireRole('DRIVER'), tripController.stopTrip);
router.post('/:id/interrupt', requireRole('DRIVER'), validateBody(interruptTripSchema), tripController.interruptTrip);
router.post('/:id/update-route', requireRole('DRIVER'), validateBody(updateTripRouteSchema), tripController.updateTripRoute);
router.post('/:id/location', requireRole('DRIVER'), validateBody(locationUpdateSchema), tripController.updateLocation);

export default router;
