import { z } from 'zod';

export const createDepartmentSchema = z.object({
  name: z.string().min(2, 'Department name is required').trim(),
  departmentCode: z.string().min(2, 'Department code is required').trim().toUpperCase(),
  description: z.string().optional().default(''),
  incidentTypes: z.array(z.string()).min(1, 'At least one incident category is required'),
  regions: z.array(z.string()).optional().default(['ALL']),
  contactPhone: z.string().optional().nullable(),
  contactEmail: z.string().email('Invalid contact email format').optional().nullable(),
  isActive: z.boolean().optional().default(true)
});

export const updateDepartmentSchema = createDepartmentSchema.partial();
