import http from 'http';
import { createApp } from './src/app.js';
import { env, validateEnvironment } from './src/config/environment.js';
import { connectDatabase, disconnectDatabase } from './src/config/database.js';
import { initializeSocket } from './src/config/socket.js';
import { seedAdmin } from './src/seeders/adminSeeder.js';
import { seedDepartments } from './src/seeders/departmentSeeder.js';
import { seedServiceCenters } from './src/seeders/serviceCenterSeeder.js';
import { logger } from './src/utils/logger.js';

async function startServer() {
  try {
    // 1. Validate environment configuration
    validateEnvironment();
    logger.info('[Startup] Environment configuration verified successfully.');

    // 2. Connect to local MongoDB Community Server
    await connectDatabase();

    // 3. Auto-seed initial admin and demo reference data if needed
    try {
      const admin = await seedAdmin();
      await seedDepartments();
      await seedServiceCenters(admin);
    } catch (seedErr) {
      logger.warn(`[Startup Seeder Warning] Non-fatal seeding issue: ${seedErr.message}`);
    }

    // 4. Create Express app and HTTP server
    const app = createApp();
    const server = http.createServer(app);

    // 5. Initialize Socket.IO with server
    const io = initializeSocket(server);

    // 6. Start listening
    const PORT = env.PORT || 5000;

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        logger.error(`[Startup Error] Port ${PORT} is already in use.`);
        logger.error(`[Fix] Kill the process holding port ${PORT}:  netstat -ano | findstr :${PORT}  then  taskkill /PID <pid> /F`);
        // Do NOT call process.exit() here — node --watch would restart and loop forever.
        // Destroy the server cleanly so the process terminates on its own.
        server.close();
      } else {
        logger.error(`[Server Error] ${err.message}`);
        server.close();
      }
    });

    server.listen(PORT, () => {
      logger.info('===========================================================');
      logger.info(`🚀 MTAAFIX Backend running in [${env.NODE_ENV}] mode`);
      logger.info(`📡 Server Address: http://localhost:${PORT}`);
      logger.info(`📚 Swagger OpenAPI: http://localhost:${PORT}/api-docs`);
      logger.info(`💚 Health Check: http://localhost:${PORT}/health`);
      logger.info(`💾 Local MongoDB: ${env.MONGODB_URI}`);
      logger.info('===========================================================');
    });

    // 7. Handle Graceful Shutdown
    const handleShutdown = async (signal) => {
      logger.info(`[Shutdown] Received ${signal}. Gracefully stopping server...`);
      server.close(async () => {
        logger.info('[Shutdown] HTTP server closed.');
        if (io) {
          io.close();
          logger.info('[Shutdown] Socket.IO closed.');
        }
        await disconnectDatabase();
        logger.info('[Shutdown] MTAAFIX process terminated cleanly.');
        process.exit(0);
      });

      // Force terminate if graceful shutdown takes too long
      setTimeout(() => {
        logger.error('[Shutdown] Forced shutdown due to timeout.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));

    return { app, server, io };
  } catch (error) {
    logger.error(`[Startup Fatal Error] ${error.message}`, error.stack);
    process.exit(1);
  }
}

// Start if executed directly
if (process.argv[1] && process.argv[1].endsWith('server.js')) {
  startServer();
}

export { startServer };
