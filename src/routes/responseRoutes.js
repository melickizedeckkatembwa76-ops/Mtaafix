import { Router } from 'express';
import { createResponse, getResponsesByIncident } from '../controllers/responseController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validationMiddleware.js';
import { createResponseSchema } from '../validators/responseValidators.js';

const router = Router();

router.post('/', authenticate, requireAdmin, validate(createResponseSchema), createResponse);
router.get('/incident/:incidentId', authenticate, getResponsesByIncident);

export default router;
