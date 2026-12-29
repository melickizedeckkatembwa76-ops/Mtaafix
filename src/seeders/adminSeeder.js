import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';

/**
 * Seed initial administrative account from environment variables
 * Only creates the account if no account with ADMIN_EMAIL exists.
 */
export async function seedAdmin() {
  try {
    const existingAdmin = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });

    if (existingAdmin) {
      logger.info(`[Admin Seeder] Administrator account (${env.ADMIN_EMAIL}) already exists. Skipping.`);
      return existingAdmin;
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, salt);

    const admin = await User.create({
      fullName: env.ADMIN_NAME,
      username: 'admin',
      email: env.ADMIN_EMAIL.toLowerCase(),
      phoneNumber: '+255700000000',
      passwordHash,
      role: 'ADMIN',
      isActive: true,
      isVerified: true
    });

    logger.info(`[Admin Seeder] Successfully created initial administrator account: ${admin.email} (Role: ADMIN)`);
    return admin;
  } catch (error) {
    logger.error(`[Admin Seeder Error] Failed to seed administrator: ${error.message}`);
    throw error;
  }
}
