import mongoose from 'mongoose';

const pointSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['Point'],
    required: true,
    default: 'Point'
  },
  coordinates: {
    type: [Number], // [longitude, latitude]
    required: true,
    validate: {
      validator: function (val) {
        return (
          Array.isArray(val) &&
          val.length === 2 &&
          val[0] >= -180 &&
          val[0] <= 180 &&
          val[1] >= -90 &&
          val[1] <= 90
        );
      },
      message: 'Coordinates must be [longitude, latitude]'
    }
  }
}, { _id: false });

const mediaSchema = new mongoose.Schema({
  filename: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  path: { type: String, required: true },
  mediaType: { type: String, enum: ['image', 'video'], required: true },
  processed: { type: Boolean, default: false },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: true });

const recommendedCenterSchema = new mongoose.Schema({
  serviceCenterId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCenter', required: true },
  name: { type: String, required: true },
  departmentName: { type: String },
  centerType: { type: String },
  directDistanceMeters: { type: Number, required: true },
  directDistanceKm: { type: Number, required: true },
  roadDistanceMeters: { type: Number, default: null },
  roadDistanceKm: { type: Number, default: null },
  estimatedTravelTimeSeconds: { type: Number, default: null },
  distanceSource: { type: String, default: 'HAVERSINE' }
}, { _id: false });

const incidentSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
      index: true
    },
    incidentType: {
      type: String,
      required: [true, 'Incident type is required'],
      enum: [
        'FIRE',
        'VIOLENCE',
        'THEFT',
        'WATER_LEAKAGE',
        'WASTE_MANAGEMENT',
        'ROAD_ACCIDENT',
        'MEDICAL_EMERGENCY',
        'DAMAGED_INFRASTRUCTURE',
        'OTHER'
      ],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      maxlength: 200
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'MEDIUM',
      index: true
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
      default: 'PENDING',
      index: true
    },
    reporterLocation: {
      type: pointSchema,
      default: null
    },
    incidentLocation: {
      type: pointSchema,
      required: [true, 'Incident location coordinates are required']
    },
    selectedTargetLocation: {
      name: { type: String, trim: true, default: null },
      category: { type: String, trim: true, default: null },
      externalId: { type: String, trim: true, default: null },
      landmarkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Landmark', default: null },
      source: { type: String, trim: true, default: null },
      isVerified: { type: Boolean, default: false },
      location: { type: pointSchema, default: undefined }
    },
    locationDetails: {
      type: String,
      trim: true,
      default: ''
    },
    region: {
      type: String,
      trim: true,
      default: null,
      index: true
    },
    district: {
      type: String,
      trim: true,
      default: null,
      index: true
    },
    ward: {
      type: String,
      trim: true,
      default: null
    },
    landmark: {
      type: String,
      trim: true,
      default: null
    },
    evidence: {
      type: [mediaSchema],
      default: []
    },
    assignedDepartments: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Department',
        index: true
      }
    ],
    recommendedServiceCenters: {
      type: [recommendedCenterSchema],
      default: []
    },
    nearestServiceCenter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceCenter',
      default: null
    },
    distanceMeters: {
      type: Number,
      default: null
    },
    roadDistanceMeters: {
      type: Number,
      default: null
    },
    estimatedTravelTimeSeconds: {
      type: Number,
      default: null
    },
    dispatchRoute: {
      source: {
        label: { type: String, trim: true, default: null },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
      },
      destination: {
        label: { type: String, trim: true, default: null },
        lat: { type: Number, default: null },
        lng: { type: Number, default: null }
      },
      distanceMeters: { type: Number, default: null },
      distanceKm: { type: Number, default: null },
      durationSeconds: { type: Number, default: null },
      etaMinutes: { type: Number, default: null },
      geometry: { type: mongoose.Schema.Types.Mixed, default: null },
      steps: { type: [mongoose.Schema.Types.Mixed], default: [] },
      provider: { type: String, default: 'NONE' },
      isApproximate: { type: Boolean, default: false },
      routingError: { type: String, default: null },
      googleMapsUrl: { type: String, default: null }
    },
    assignmentNotes: {
      type: String,
      trim: true,
      default: ''
    },
    submittedAt: {
      type: Date,
      default: Date.now
    },
    resolvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

incidentSchema.index({ incidentLocation: '2dsphere' });
incidentSchema.index({ region: 1, district: 1 });
incidentSchema.index({ incidentType: 1, status: 1 });
incidentSchema.index({ createdAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
