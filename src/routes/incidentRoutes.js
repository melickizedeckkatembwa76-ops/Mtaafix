import { Router } from 'express';
import {
  createIncident,
  getIncidents,
  getMyReports,
  getIncidentById,
  getIncidentByTracking,
  updateIncidentStatus,
  assignDepartments,
  deleteIncident
} from '../controllers/incidentController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';
import { handleUpload } from '../middleware/uploadMiddleware.js';
import { validate } from '../middleware/validationMiddleware.js';
import {
  createIncidentSchema,
  updateStatusSchema,
  assignDepartmentSchema
} from '../validators/incidentValidators.js';

const router = Router();

// Citizen report submission with media upload
router.post('/', authenticate, handleUpload, validate(createIncidentSchema), createIncident);

// List incidents (filtered by ownership for citizens, all for admins)
router.get('/', authenticate, getIncidents);

// Specific citizen route for their reports
router.get('/my-reports', authenticate, getMyReports);

// Public or citizen tracking by tracking number
router.get('/tracking/:trackingNumber', getIncidentByTracking);

// Detailed incident view by ID
router.get('/:id', authenticate, getIncidentById);

// Admin status update
router.patch('/:id/status', authenticate, requireAdmin, validate(updateStatusSchema), updateIncidentStatus);

// Admin department assignment
router.patch('/:id/assign', authenticate, requireAdmin, validate(assignDepartmentSchema), assignDepartments);

// Admin delete incident (e.g. resolved or outdated reports)
router.delete('/:id', authenticate, requireAdmin, deleteIncident);

export default router;
