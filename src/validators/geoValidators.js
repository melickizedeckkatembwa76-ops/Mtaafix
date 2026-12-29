import { z } from 'zod';
import { LANDMARK_CATEGORIES } from '../models/Landmark.js';

export const reverseGeoSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180)
});

export const resolveLocationSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracyMeters: z.coerce.number().nullable().optional(),
  timestamp: z.coerce.number().nullable().optional()
});

export const currentLocationSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  accuracyMeters: z.coerce.number().positive().nullable().optional(),
  timestamp: z.coerce.number().nullable().optional(),
  maxAgeMs: z.coerce.number().positive().max(600000).optional()
});

export const nearbyServicesSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  departmentId: z.string().optional().nullable(),
  centerType: z.string().optional().nullable(),
  maxDistanceMeters: z.coerce.number().positive().optional().default(50000),
  limit: z.coerce.number().int().positive().max(50).optional().default(5)
});

export const searchFeedbackSchema = z.object({
  query: z.string().min(1).max(250).trim(),
  selectedLandmarkId: z.string().regex(/^[0-9a-fA-F]{24}$/).nullable().optional(),
  selectedExternalId: z.string().max(120).nullable().optional(),
  selectedCandidate: z.object({
    candidateId: z.string().optional(),
    name: z.string().min(1),
    officialName: z.string().optional().nullable(),
    category: z.string().optional().nullable(),
    region: z.string().optional().nullable(),
    district: z.string().optional().nullable(),
    ward: z.string().optional().nullable(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    source: z.string().optional().nullable(),
    score: z.number().nullable().optional(),
    isVerified: z.boolean().optional()
  }),
  rejectedCandidates: z
    .array(
      z.object({
        candidateId: z.string().optional(),
        name: z.string(),
        category: z.string().optional().nullable(),
        region: z.string().optional().nullable(),
        district: z.string().optional().nullable(),
        ward: z.string().optional().nullable(),
        source: z.string().optional().nullable(),
        score: z.number().nullable().optional()
      })
    )
    .max(20)
    .optional()
    .default([]),
  searchContext: z
    .object({
      biasLocation: z
        .object({
          latitude: z.number().nullable().optional(),
          longitude: z.number().nullable().optional(),
          accuracyMeters: z.number().nullable().optional()
        })
        .nullable()
        .optional(),
      candidateCount: z.number().int().nonnegative().optional(),
      ambiguous: z.boolean().optional(),
      modelMode: z.string().optional()
    })
    .optional(),
  feedbackType: z
    .enum(['USER_SELECTION', 'ADMIN_VERIFICATION', 'ADMIN_CORRECTION', 'ADMIN_ALIAS_ADDITION'])
    .optional()
    .default('USER_SELECTION'),
  verifiedCorrection: z
    .object({
      canonicalName: z.string().min(2).optional(),
      approvedAliases: z.array(z.string().min(1)).optional(),
      latitude: z.coerce.number().min(-90).max(90).optional(),
      longitude: z.coerce.number().min(-180).max(180).optional(),
      source: z.string().min(2).optional()
    })
    .optional()
});

export const createLandmarkSchema = z.object({
  name: z.string().min(2).max(200).trim(),
  officialName: z.string().max(250).trim().optional(),
  aliases: z.array(z.string().min(1).trim()).optional().default([]),
  category: z.enum(LANDMARK_CATEGORIES).default('OTHER'),
  description: z.string().max(500).optional(),
  region: z.string().min(2).trim(),
  district: z.string().trim().optional().nullable(),
  ward: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  boundary: z
    .object({
      type: z.enum(['Polygon', 'MultiPolygon']),
      coordinates: z.any()
    })
    .optional()
    .nullable(),
  externalId: z.string().trim().optional().nullable(),
  verificationSource: z.string().min(2).trim().default('Admin geographic verification'),
  verificationStatus: z.enum(['UNVERIFIED', 'PENDING_REVIEW', 'VERIFIED', 'OFFICIAL']).default('VERIFIED')
});

export const computeRouteSchema = z.object({
  source: z.object({
    label: z.string().max(250).optional().nullable(),
    lat: z.coerce.number(),
    lng: z.coerce.number()
  }),
  destination: z.object({
    label: z.string().max(250).optional().nullable(),
    lat: z.coerce.number(),
    lng: z.coerce.number()
  }),
  provider: z.enum(['osrm', 'ors']).optional()
});
