import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null, // null means targeted to all admins / broadcast
      index: true
    },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true
    },
    notificationType: {
      type: String,
      enum: [
        'NEW_INCIDENT',
        'INCIDENT_ACKNOWLEDGED',
        'DEPARTMENT_ASSIGNED',
        'ADMIN_RESPONSE',
        'STATUS_CHANGE',
        'INCIDENT_RESOLVED',
        'SYSTEM_ALERT'
      ],
      required: true,
      index: true
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
