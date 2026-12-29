import mongoose from 'mongoose';

const responseSchema = new mongoose.Schema(
  {
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      required: [true, 'Incident reference is required'],
      index: true
    },
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin reference is required'],
      index: true
    },
    message: {
      type: String,
      required: [true, 'Response message is required'],
      trim: true
    },
    responseType: {
      type: String,
      enum: ['STATUS_UPDATE', 'PUBLIC_NOTICE', 'DISPATCH_UPDATE', 'CITIZEN_INQUIRY_REPLY'],
      default: 'STATUS_UPDATE'
    },
    previousStatus: {
      type: String,
      enum: ['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
      default: null
    },
    newStatus: {
      type: String,
      enum: ['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
      default: null
    }
  },
  {
    timestamps: true
  }
);

responseSchema.index({ incidentId: 1, createdAt: -1 });

export const Response = mongoose.model('Response', responseSchema);
