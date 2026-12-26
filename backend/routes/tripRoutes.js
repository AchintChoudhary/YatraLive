import { Router } from 'express';
import * as tripController from '../controllers/tripController.js';
import { authenticate, optionalAuthenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  startTripSchema,
  interruptTripSchema,
  updateTripRouteSchema,
  locationUpdateSchema,
} from '../validators/tripValidator.js';

const router = Router();

router.post('/start', authenticate, requireRole('DRIVER'), validateBody(startTripSchema), tripController.startTrip);
router.get('/active', authenticate, requireRole('DRIVER'), tripController.getActiveTrip);
router.get('/history', authenticate, requireRole('DRIVER'), tripController.getTripHistory);
router.get('/:id', optionalAuthenticate, tripController.getTripById);
router.post('/:id/stop', authenticate, requireRole('DRIVER'), tripController.stopTrip);
router.post('/:id/interrupt', authenticate, requireRole('DRIVER'), validateBody(interruptTripSchema), tripController.interruptTrip);
router.post('/:id/update-route', authenticate, requireRole('DRIVER'), validateBody(updateTripRouteSchema), tripController.updateTripRoute);
router.post('/:id/location', authenticate, requireRole('DRIVER'), validateBody(locationUpdateSchema), tripController.updateLocation);

export default router;
