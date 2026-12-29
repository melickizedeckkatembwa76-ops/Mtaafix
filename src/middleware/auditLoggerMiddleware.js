import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

/**
 * Record an administrative activity in the audit log
 *
 * @param {Object} params
 * @param {string} params.actorId
 * @param {string} params.action
 * @param {string} params.entityType
 * @param {string|Object} params.entityId
 * @param {Object} [params.metadata]
 * @param {string} [params.ipAddress]
 */
export async function logAuditTrail({
  actorId,
  action,
  entityType,
  entityId,
  metadata = {},
  ipAddress = null
}) {
  try {
    await AuditLog.create({
      actorId,
      action,
      entityType,
      entityId,
      metadata,
      ipAddress
    });
  } catch (err) {
    logger.error(`[AuditLog Error] Failed to write audit record: ${err.message}`);
  }
}
