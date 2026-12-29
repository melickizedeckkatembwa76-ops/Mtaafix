import { z } from 'zod';

export const createServiceCenterSchema = z.object({
  name: z.string().min(2, 'Center name is required').trim(),
  departmentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid department ObjectId'),
  centerType: z.enum([
    'POLICE_STATION',
    'FIRE_STATION',
    'HOSPITAL',
    'HEALTH_CENTER',
    'WATER_OFFICE',
    'MUNICIPAL_OFFICE',
    'OTHER'
  ]).default('OTHER'),
  region: z.string().min(2, 'Region is required').trim(),
  district: z.string().min(2, 'District is required').trim(),
  ward: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  phoneNumber: z.string().optional().nullable(),
  email: z.string().email('Invalid email address format').optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180),
  latitude: z.coerce.number().min(-90).max(90),
  coverageRegions: z.array(z.string()).optional().default([]),
  operatingHours: z.string().optional().default('24/7'),
  isVerified: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true)
});

export const updateServiceCenterSchema = createServiceCenterSchema.partial();
