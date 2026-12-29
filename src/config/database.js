import mongoose from 'mongoose';
import { env } from './environment.js';
import { logger } from '../utils/logger.js';

let isConnected = false;

export async function connectDatabase() {
  if (isConnected) {
    logger.info('Using existing MongoDB connection');
    return mongoose.connection;
  }

  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true // Ensure 2dsphere and unique indexes build automatically
    });

    isConnected = true;
    logger.info(`[MongoDB Connected] Successfully connected to database: ${conn.connection.name} at ${conn.connection.host}:${conn.connection.port}`);

    mongoose.connection.on('error', (err) => {
      logger.error(`[MongoDB Runtime Error] ${err.message}`);
      isConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('[MongoDB Disconnected] Lost connection to database');
      isConnected = false;
    });

    return conn.connection;
  } catch (error) {
    logger.error(`[MongoDB Connection Error] Failed to connect to ${env.MONGODB_URI}: ${error.message}`);
    throw error;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDatabase() {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('[MongoDB Disconnected] Database connection closed');
  }
}
