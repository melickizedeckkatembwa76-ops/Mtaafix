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
          val[0] <= 180 && // longitude
          val[1] >= -90 &&
          val[1] <= 90 // latitude
        );
      },
      message: 'Coordinates must be [longitude, latitude] with valid ranges'
    }
  }
}, { _id: false });

const serviceCenterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service center name is required'],
      trim: true
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required'],
      index: true
    },
    centerType: {
      type: String,
      required: [true, 'Center type is required'],
      enum: ['POLICE_STATION', 'FIRE_STATION', 'HOSPITAL', 'HEALTH_CENTER', 'WATER_OFFICE', 'MUNICIPAL_OFFICE', 'OTHER'],
      default: 'OTHER',
      index: true
    },
    region: {
      type: String,
      required: [true, 'Region is required'],
      trim: true,
      index: true
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true,
      index: true
    },
    ward: {
      type: String,
      trim: true,
      default: null
    },
    address: {
      type: String,
      trim: true,
      default: null
    },
    phoneNumber: {
      type: String,
      trim: true,
      default: null
    },
    email: {
      type: String,
      trim: true,
      default: null
    },
    location: {
      type: pointSchema,
      required: true
    },
    coverageRegions: {
      type: [String],
      default: []
    },
    operatingHours: {
      type: String,
      trim: true,
      default: '24/7'
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    isVerified: {
      type: Boolean,
      default: false,
      index: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
);

// MongoDB 2dsphere index on location for geospatial queries ($near, $geoNear)
serviceCenterSchema.index({ location: '2dsphere' });
serviceCenterSchema.index({ region: 1, district: 1 });
serviceCenterSchema.index({ isActive: 1, isVerified: 1 });

export const ServiceCenter = mongoose.model('ServiceCenter', serviceCenterSchema);
