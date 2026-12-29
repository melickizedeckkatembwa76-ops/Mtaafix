import { Router } from 'express';
import {
  getDashboardOverview,
  getIncidentsByCategory,
  getIncidentsByRegion,
  getRecentIncidents,
  getAuditLogs
} from '../controllers/adminDashboardController.js';
import { authenticate, requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

// Protect all dashboard routes
router.use(authenticate, requireAdmin);

router.get('/overview', getDashboardOverview);
router.get('/incidents-by-category', getIncidentsByCategory);
router.get('/incidents-by-region', getIncidentsByRegion);
router.get('/recent-incidents', getRecentIncidents);
router.get('/audit-logs', getAuditLogs);

export default router;
