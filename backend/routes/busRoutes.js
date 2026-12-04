import { Router } from 'express';
import * as busController from '../controllers/busController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { createBusSchema, updateBusSchema } from '../validators/busValidator.js';

const router = Router();

router.use(authenticate, requireRole('DRIVER'));

router.post('/', validateBody(createBusSchema), busController.createBus);
router.get('/my-buses', busController.getMyBuses);
router.get('/:id', busController.getBusById);
router.patch('/:id', validateBody(updateBusSchema), busController.updateBus);
router.delete('/:id', busController.deleteBus);

export default router;
