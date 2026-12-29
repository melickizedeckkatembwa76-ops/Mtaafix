import { Router } from 'express';
import { isDatabaseConnected } from '../config/database.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { PythonGeoMLClient } from '../services/PythonGeoMLClient.js';

import authRoutes from './authRoutes.js';
import geoRoutes from './geoRoutes.js';
import incidentRoutes from './incidentRoutes.js';
import departmentRoutes from './departmentRoutes.js';
import serviceCenterRoutes from './serviceCenterRoutes.js';
import responseRoutes from './responseRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import adminDashboardRoutes from './adminDashboardRoutes.js';

const apiV1Router = Router();

// Health check endpoint
apiV1Router.get('/health', async (req, res) => {
  const dbConnected = isDatabaseConnected();
  const pyHealth = await PythonGeoMLClient.checkHealth();
  return ApiResponse.success(
    res,
    dbConnected ? 200 : 503,
    'MTAAFIX Backend Service Health',
    {
      status: dbConnected ? 'UP' : 'DEGRADED',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        status: dbConnected ? 'CONNECTED' : 'DISCONNECTED',
        name: 'mtaafix',
        type: 'MongoDB Community Server'
      },
      services: {
        reverseGeocoding: 'ACTIVE',
        placeSearchPhoton: 'ACTIVE',
        pythonGeoML: pyHealth.reachable ? 'ACTIVE' : 'FALLBACK_MODE',
        pythonModelMode: pyHealth.modelMode || 'NODE_FALLBACK',
        routingOSRM: 'ACTIVE',
        socketIO: 'ACTIVE'
      }
    }
  );
});

// Mount module routes under /api/v1
apiV1Router.use('/auth', authRoutes);
apiV1Router.use('/geo', geoRoutes);
apiV1Router.use('/incidents', incidentRoutes);
apiV1Router.use('/departments', departmentRoutes);
apiV1Router.use('/service-centers', serviceCenterRoutes);
apiV1Router.use('/responses', responseRoutes);
apiV1Router.use('/notifications', notificationRoutes);
apiV1Router.use('/admin/dashboard', adminDashboardRoutes);

export default apiV1Router;
