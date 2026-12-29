import { Notification } from '../models/Notification.js';
import { getSocketIO } from '../config/socket.js';
import { logger } from '../utils/logger.js';

export class NotificationService {
  /**
   * Create and persist a notification, then broadcast via Socket.IO
   */
  static async createNotification({ recipientId = null, incidentId = null, title, message, notificationType }) {
    try {
      const notification = await Notification.create({
        recipientId,
        incidentId,
        title,
        message,
        notificationType,
        isRead: false
      });

      const io = getSocketIO();
      if (io) {
        if (recipientId) {
          // Send to specific user room
          io.to(`user_${recipientId.toString()}`).emit('notification:new', notification);
        } else {
          // Send to all administrators
          io.to('admin_room').emit('notification:new', notification);
        }
      }

      return notification;
    } catch (error) {
      logger.error(`[NotificationService] Error creating notification: ${error.message}`);
      return null;
    }
  }

  /**
   * Broadcast a newly submitted incident
   */
  static async notifyNewIncident(incident) {
    const io = getSocketIO();
    if (io) {
      io.to('admin_room').emit('incident:new', {
        trackingNumber: incident.trackingNumber,
        incidentId: incident._id,
        incidentType: incident.incidentType,
        title: incident.title,
        priority: incident.priority,
        region: incident.region,
        district: incident.district,
        submittedAt: incident.submittedAt
      });
    }

    // Persist system alert notification for admins
    await this.createNotification({
      recipientId: null, // all admins
      incidentId: incident._id,
      title: `New Incident Reported: ${incident.trackingNumber}`,
      message: `A new ${incident.priority} priority incident (${incident.incidentType}) was reported in ${incident.district || incident.region || 'Tanzania'}.`,
      notificationType: 'NEW_INCIDENT'
    });
  }

  /**
   * Notify citizen and admins when incident status changes
   */
  static async notifyStatusChange(incident, previousStatus, newStatus, message) {
    const io = getSocketIO();
    if (io) {
      const payload = {
        incidentId: incident._id,
        trackingNumber: incident.trackingNumber,
        previousStatus,
        newStatus,
        updatedAt: new Date()
      };

      io.to(`user_${incident.reporterId.toString()}`).emit('incident:updated', payload);
      io.to('admin_room').emit('incident:updated', payload);
    }

    // Persist notification for the citizen reporter
    const notifType = newStatus === 'RESOLVED' ? 'INCIDENT_RESOLVED' : 'STATUS_CHANGE';
    await this.createNotification({
      recipientId: incident.reporterId,
      incidentId: incident._id,
      title: `Incident Status Update: ${incident.trackingNumber}`,
      message: message || `Your report status has been updated to "${newStatus}".`,
      notificationType: notifType
    });
  }

  /**
   * Notify when a department or service center is assigned/reassigned
   */
  static async notifyDepartmentAssigned(incident, departmentNames) {
    const io = getSocketIO();
    if (io) {
      const payload = {
        incidentId: incident._id,
        trackingNumber: incident.trackingNumber,
        departments: departmentNames,
        updatedAt: new Date()
      };

      io.to(`user_${incident.reporterId.toString()}`).emit('incident:assigned', payload);
      io.to('admin_room').emit('incident:assigned', payload);
    }

    await this.createNotification({
      recipientId: incident.reporterId,
      incidentId: incident._id,
      title: `Department Assigned: ${incident.trackingNumber}`,
      message: `Your report has been assigned to: ${departmentNames.join(', ')}.`,
      notificationType: 'DEPARTMENT_ASSIGNED'
    });
  }

  /**
   * Notify when an administrator posts an official response
   */
  static async notifyAdminResponse(incident, response) {
    const io = getSocketIO();
    if (io) {
      const payload = {
        incidentId: incident._id,
        trackingNumber: incident.trackingNumber,
        responseId: response._id,
        message: response.message,
        responseType: response.responseType,
        createdAt: response.createdAt
      };

      io.to(`user_${incident.reporterId.toString()}`).emit('response:new', payload);
      io.to('admin_room').emit('response:new', payload);
    }

    await this.createNotification({
      recipientId: incident.reporterId,
      incidentId: incident._id,
      title: `Official Response: ${incident.trackingNumber}`,
      message: `Administrator replied: "${response.message.slice(0, 100)}${response.message.length > 100 ? '...' : ''}"`,
      notificationType: 'ADMIN_RESPONSE'
    });
  }
}
