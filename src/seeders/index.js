import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { validateEnvironment } from '../config/environment.js';
import { seedAdmin } from './adminSeeder.js';
import { seedDepartments } from './departmentSeeder.js';
import { seedServiceCenters } from './serviceCenterSeeder.js';
import { seedLandmarks } from './landmarkSeeder.js';
import { logger } from '../utils/logger.js';

export async function runAllSeeders() {
  logger.info('[Seeder Runner] Starting database seeding process...');
  validateEnvironment();
  await connectDatabase();

  const admin = await seedAdmin();
  await seedDepartments();
  await seedServiceCenters(admin);
  await seedLandmarks();

  logger.info('[Seeder Runner] All seeders completed successfully.');
}

// If executed directly from command line (e.g. npm run seed)
if (process.argv[1] && process.argv[1].endsWith('index.js')) {
  runAllSeeders()
    .then(async () => {
      logger.info('[Seeder Runner] Seeding finished. Exiting.');
      await disconnectDatabase();
      process.exit(0);
    })
    .catch(async (error) => {
      logger.error(`[Seeder Runner Error] ${error.message}`);
      await disconnectDatabase();
      process.exit(1);
    });
}
