import mongoose from 'mongoose';

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      validate: {
        validator: (val) =>
          Array.isArray(val) && val.length === 2 && val[0] >= -180 && val[0] <= 180 && val[1] >= -90 && val[1] <= 90,
        message: 'Point coordinates must be [longitude, latitude]'
      }
    }
  },
  { _id: false }
);

const candidateSnapshotSchema = new mongoose.Schema(
  {
    candidateId: { type: String, trim: true },
    name: { type: String, trim: true },
    officialName: { type: String, trim: true },
    category: { type: String, trim: true },
    region: { type: String, trim: true, default: null },
    district: { type: String, trim: true, default: null },
    ward: { type: String, trim: true, default: null },
    location: { type: pointSchema, default: undefined },
    source: { type: String, trim: true },
    score: { type: Number, default: null },
    isVerified: { type: Boolean, default: false }
  },
  { _id: false }
);

const locationSearchFeedbackSchema = new mongoose.Schema(
  {
    query: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250
    },
    normalizedQuery: {
      type: String,
      trim: true,
      index: true
    },
    selectedLandmarkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Landmark',
      default: null,
      index: true
    },
    selectedExternalId: {
      type: String,
      trim: true,
      default: null
    },
    selectedCandidate: {
      type: candidateSnapshotSchema,
      required: true
    },
    rejectedCandidates: {
      type: [candidateSnapshotSchema],
      default: []
    },
    searchContext: {
      biasLocation: {
        latitude: { type: Number, default: null },
        longitude: { type: Number, default: null },
        accuracyMeters: { type: Number, default: null }
      },
      candidateCount: { type: Number, default: 0 },
      ambiguous: { type: Boolean, default: false },
      modelMode: { type: String, trim: true, default: 'COLD_START_HYBRID' }
    },
    feedbackType: {
      type: String,
      enum: ['USER_SELECTION', 'ADMIN_VERIFICATION', 'ADMIN_CORRECTION', 'ADMIN_ALIAS_ADDITION'],
      default: 'USER_SELECTION',
      index: true
    },
    verifiedCorrection: {
      canonicalName: { type: String, trim: true },
      approvedAliases: { type: [String], default: [] },
      location: { type: pointSchema, default: undefined },
      source: { type: String, trim: true }
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    collection: 'locationSearchFeedback',
    timestamps: false
  }
);

locationSearchFeedbackSchema.index({ feedbackType: 1, createdAt: -1 });

export const LocationSearchFeedback = mongoose.model(
  'LocationSearchFeedback',
  locationSearchFeedbackSchema,
  'locationSearchFeedback'
);
