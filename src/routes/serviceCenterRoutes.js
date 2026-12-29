import { Router } from 'express';
import {
  getAllServiceCenters,
  getServiceCenterById,
  getNearbyServiceCenters,
  createServiceCenter,
  updateServiceCenter,
  verifyServiceCenter,
  deleteServiceCenter
} from '../controllers/serviceCenterController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validationMiddleware.js';
import { createServiceCenterSchema, updateServiceCenterSchema } from '../validators/serviceCenterValidators.js';

const router = Router();

// Public / client queries
router.get('/', getAllServiceCenters);
router.get('/nearby', getNearbyServiceCenters);
router.get('/:id', getServiceCenterById);

// Administrative operations
router.post('/', authenticate, requireAdmin, validate(createServiceCenterSchema), createServiceCenter);
router.patch('/:id', authenticate, requireAdmin, validate(updateServiceCenterSchema), updateServiceCenter);
router.patch('/:id/verify', authenticate, requireAdmin, verifyServiceCenter);
router.delete('/:id', authenticate, requireAdmin, deleteServiceCenter);

export default router;
