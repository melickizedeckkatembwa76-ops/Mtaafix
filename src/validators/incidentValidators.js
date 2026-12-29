import { z } from 'zod';

const coordinatesSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180)
});

export const createIncidentSchema = z.object({
  incidentType: z.enum([
    'FIRE',
    'VIOLENCE',
    'THEFT',
    'WATER_LEAKAGE',
    'WASTE_MANAGEMENT',
    'ROAD_ACCIDENT',
    'MEDICAL_EMERGENCY',
    'DAMAGED_INFRASTRUCTURE',
    'OTHER'
  ], {
    errorMap: () => ({ message: 'Invalid incident type category' })
  }),
  title: z.string().min(3, 'Title must be at least 3 characters').max(200, 'Title cannot exceed 200 characters').trim(),
  description: z.string().min(5, 'Description must be at least 5 characters').trim(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional().default('MEDIUM'),
  // Latitude and Longitude of the incident
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  // Optional separate reporter current location
  reporterLatitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  reporterLongitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  // Optional selected searched target place metadata (JSON string when FormData or object when JSON)
  selectedTargetLocation: z.union([z.string(), z.record(z.any())]).optional().nullable(),
  locationDetails: z.string().optional().nullable(),
  landmark: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  ward: z.string().optional().nullable()
});

export const updateStatusSchema = z.object({
  status: z.enum(['PENDING', 'ACKNOWLEDGED', 'UNDER_REVIEW', 'IN_PROGRESS', 'RESOLVED', 'REJECTED']),
  message: z.string().optional().nullable()
});

export const assignDepartmentSchema = z.object({
  departmentIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Department ObjectId')).min(1, 'At least one department ID is required'),
  assignmentNotes: z.string().optional().nullable()
});
