import { Incident } from '../models/Incident.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { ServiceCenter } from '../models/ServiceCenter.js';
import { AuditLog } from '../models/AuditLog.js';
import { ApiResponse } from '../utils/apiResponse.js';

/**
 * High-level system overview statistics
 */
export async function getDashboardOverview(req, res, next) {
  try {
    const [
      totalIncidents,
      pendingIncidents,
      inProgressIncidents,
      resolvedIncidents,
      rejectedIncidents,
      totalCitizens,
      totalDepartments,
      totalVerifiedCenters
    ] = await Promise.all([
      Incident.countDocuments(),
      Incident.countDocuments({ status: 'PENDING' }),
      Incident.countDocuments({ status: { $in: ['IN_PROGRESS', 'UNDER_REVIEW', 'ACKNOWLEDGED'] } }),
      Incident.countDocuments({ status: 'RESOLVED' }),
      Incident.countDocuments({ status: 'REJECTED' }),
      User.countDocuments({ role: 'USER' }),
      Department.countDocuments({ isActive: true }),
      ServiceCenter.countDocuments({ isActive: true, isVerified: true })
    ]);

    const resolutionRate = totalIncidents > 0 ? parseFloat(((resolvedIncidents / totalIncidents) * 100).toFixed(1)) : 0;

    return ApiResponse.success(res, 200, 'Dashboard overview metrics retrieved', {
      incidents: {
        total: totalIncidents,
        pending: pendingIncidents,
        inProgress: inProgressIncidents,
        resolved: resolvedIncidents,
        rejected: rejectedIncidents,
        resolutionRatePercentage: resolutionRate
      },
      infrastructure: {
        totalRegisteredCitizens: totalCitizens,
        activeDepartments: totalDepartments,
        verifiedServiceCenters: totalVerifiedCenters
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Breakdown of incidents grouped by category
 */
export async function getIncidentsByCategory(req, res, next) {
  try {
    const breakdown = await Incident.aggregate([
      {
        $group: {
          _id: '$incidentType',
          count: { $sum: 1 },
          criticalCount: {
            $sum: { $cond: [{ $eq: ['$priority', 'CRITICAL'] }, 1, 0] }
          },
          resolvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);

    return ApiResponse.success(res, 200, 'Incidents by category retrieved', {
      categories: breakdown.map(b => ({
        category: b._id,
        count: b.count,
        criticalCount: b.criticalCount,
        resolvedCount: b.resolvedCount
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Breakdown of incidents grouped by Tanzanian administrative region
 */
export async function getIncidentsByRegion(req, res, next) {
  try {
    const breakdown = await Incident.aggregate([
      {
        $group: {
          _id: { $ifNull: ['$region', 'Unspecified'] },
          count: { $sum: 1 },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] }
          },
          resolvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);

    return ApiResponse.success(res, 200, 'Incidents by region retrieved', {
      regions: breakdown.map(r => ({
        region: r._id,
        count: r.count,
        pendingCount: r.pendingCount,
        resolvedCount: r.resolvedCount
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get recent incidents for admin monitoring
 */
export async function getRecentIncidents(req, res, next) {
  try {
    const limit = parseInt(req.query.limit, 10) || 10;

    const recentIncidents = await Incident.find()
      .populate('reporterId', 'fullName username email phoneNumber')
      .populate('assignedDepartments', 'name departmentCode contactPhone')
      .populate('nearestServiceCenter', 'name centerType address phoneNumber location')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return ApiResponse.success(res, 200, 'Recent incidents retrieved', {
      incidents: recentIncidents
    });
  } catch (error) {
    next(error);
  }
}

/**
 * View recent administrator audit logs
 */
export async function getAuditLogs(req, res, next) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      AuditLog.find()
        .populate('actorId', 'fullName username email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments()
    ]);

    return ApiResponse.success(
      res,
      200,
      'Audit trail logs retrieved',
      { logs },
      {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    );
  } catch (error) {
    next(error);
  }
}
