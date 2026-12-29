import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      trim: true
    },
    slug: {
      type: String,
      required: [true, 'Department slug is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    departmentCode: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    incidentTypes: {
      type: [String],
      required: [true, 'At least one supported incident type is required'],
      index: true
    },
    regions: {
      type: [String],
      default: ['ALL'], // 'ALL' or specific regions like 'Dar es Salaam', 'Arusha', etc.
      index: true
    },
    contactPhone: {
      type: String,
      trim: true,
      default: null
    },
    contactEmail: {
      type: String,
      trim: true,
      default: null
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

export const Department = mongoose.model('Department', departmentSchema);
