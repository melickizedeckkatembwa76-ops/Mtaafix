import { z } from 'zod';

export const createResponseSchema = z.object({
  incidentId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid incident ObjectId'),
  message: z.string().min(2, 'Response message is required').trim(),
  responseType: z.enum([
    'STATUS_UPDATE',
    'PUBLIC_NOTICE',
    'DISPATCH_UPDATE',
    'CITIZEN_INQUIRY_REPLY'
  ]).default('STATUS_UPDATE'),
  newStatus: z.enum([
    'PENDING',
    'ACKNOWLEDGED',
    'UNDER_REVIEW',
    'IN_PROGRESS',
    'RESOLVED',
    'REJECTED'
  ]).optional().nullable()
});
