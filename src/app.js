import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/environment.js';
import { isDatabaseConnected } from './config/database.js';
import apiV1Router from './routes/index.js';
import { swaggerSpec } from './docs/swagger.js';
import { notFoundHandler, globalErrorHandler } from './middleware/errorMiddleware.js';
import { ApiResponse } from './utils/apiResponse.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Serve uploaded media files
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIRECTORY || 'uploads')));

  // Swagger documentation
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Root health check
  app.get('/health', (_req, res) => {
    const connected = isDatabaseConnected();
    return ApiResponse.success(res, connected ? 200 : 503, 'MTAAFIX Backend Service', {
      status: connected ? 'UP' : 'DEGRADED',
      timestamp: new Date().toISOString()
    });
  });

  // Mount API v1
  app.use('/api/v1', apiV1Router);

  // 404 & global error handlers
  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
