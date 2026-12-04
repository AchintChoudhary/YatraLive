import { Router } from 'express';
import * as routeController from '../controllers/routeController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import {
  previewRouteSchema,
  createRouteSchema,
  updateRouteSchema,
} from '../validators/routeValidator.js';

const router = Router();

router.use(authenticate, requireRole('DRIVER'));

router.post('/preview', validateBody(previewRouteSchema), routeController.previewRoute);
router.post('/', validateBody(createRouteSchema), routeController.createRoute);
router.get('/my-routes', routeController.getMyRoutes);
router.get('/:id', routeController.getRouteById);
router.patch('/:id', validateBody(updateRouteSchema), routeController.updateRoute);
router.delete('/:id', routeController.deleteRoute);

export default router;
