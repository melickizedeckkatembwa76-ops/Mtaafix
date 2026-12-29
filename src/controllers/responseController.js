import { Response } from '../models/Response.js';
import { Incident } from '../models/Incident.js';
import { NotificationService } from '../services/NotificationService.js';
import { logAuditTrail } from '../middleware/auditLoggerMiddleware.js';
import { ApiResponse } from '../utils/apiResponse.js';

export async function createResponse(req, res, next) {
  try {
    const { incidentId, message, responseType = 'STATUS_UPDATE', newStatus } = req.body;

    const incident = await Incident.findById(incidentId);
    if (!incident) {
      return ApiResponse.error(res, 404, 'Referenced incident does not exist');
    }

    const previousStatus = incident.status;

    if (newStatus && newStatus !== incident.status) {
      incident.status = newStatus;
      if (newStatus === 'RESOLVED') {
        incident.resolvedAt = new Date();
      }
      await incident.save();
    }

    const response = await Response.create({
      incidentId: incident._id,
      adminId: req.user._id,
      message,
      responseType,
      previousStatus: newStatus ? previousStatus : null,
      newStatus: newStatus || null
    });

    await response.populate('adminId', 'fullName username email');

    // Notify citizen via Socket.IO and persist notification
    await NotificationService.notifyAdminResponse(incident, response);

    await logAuditTrail({
      actorId: req.user._id,
      action: 'ADMIN_RESPONSE_CREATED',
      entityType: 'Incident',
      entityId: incident._id,
      metadata: { responseId: response._id, responseType, newStatus },
      ipAddress: req.ip
    });

    return ApiResponse.success(res, 201, 'Response created and broadcast successfully', {
      response,
      incidentCurrentStatus: incident.status
    });
  } catch (error) {
    next(error);
  }
}

export async function getResponsesByIncident(req, res, next) {
  try {
    const { incidentId } = req.params;

    const incident = await Incident.findById(incidentId);
    if (!incident) {
      return ApiResponse.error(res, 404, 'Incident not found');
    }

    if (req.user.role !== 'ADMIN' && incident.reporterId.toString() !== req.user._id.toString()) {
      return ApiResponse.error(res, 403, 'Access denied to responses for this report');
    }

    const responses = await Response.find({ incidentId })
      .populate('adminId', 'fullName username')
      .sort({ createdAt: 1 })
      .lean();

    return ApiResponse.success(res, 200, 'Responses retrieved successfully', {
      count: responses.length,
      responses
    });
  } catch (error) {
    next(error);
  }
}
