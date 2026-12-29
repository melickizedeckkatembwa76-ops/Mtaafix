import mongoose from 'mongoose';

export const LANDMARK_CATEGORIES = [
  'COLLEGE_UNIVERSITY',
  'SCHOOL',
  'HOSPITAL',
  'POLICE_STATION',
  'FIRE_STATION',
  'WATER_SERVICE',
  'GOVERNMENT',
  'MUNICIPAL',
  'TRANSIT_STATION',
  'SHOPPING',
  'STADIUM_SPORTS',
  'PUBLIC_UTILITY',
  'NEIGHBORHOOD',
  'WARD',
  'DISTRICT',
  'REGION',
  'CITY_TOWN',
  'ADMIN_BOUNDARY',
  'STREET',
  'OTHER'
];

export const VERIFICATION_STATUSES = [
  'UNVERIFIED', // imported from OSM / other open data, not yet checked by a person
  'PENDING_REVIEW', // submitted or flagged for administrator review
  'VERIFIED', // checked by an administrator against an authoritative source
  'OFFICIAL', // supplied by the responsible institution or government authority
  'REJECTED' // known to be wrong / unsourced; never used for location decisions
];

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

const boundarySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Polygon', 'MultiPolygon'], required: true },
    coordinates: { type: mongoose.Schema.Types.Mixed, required: true }
  },
  { _id: false }
);

const verificationEventSchema = new mongoose.Schema(
  {
    action: { type: String, enum: ['VERIFIED', 'CORRECTED', 'REJECTED', 'ALIAS_ADDED', 'IMPORTED'], required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    source: { type: String, trim: true }, // e.g. "Site survey 2026-11-20", "Institution letter", "OSM way/363910319"
    notes: { type: String, trim: true },
    previousLocation: { type: pointSchema, default: undefined },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const landmarkSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    officialName: { type: String, trim: true },
    aliases: { type: [String], default: [] },
    // Lower-cased, punctuation-free search keys (name + officialName + aliases) maintained by pre-save hook
    searchKeys: { type: [String], default: [], index: true },
    category: { type: String, required: true, enum: LANDMARK_CATEGORIES, default: 'OTHER', index: true },
    description: { type: String, trim: true },
    region: { type: String, trim: true, default: null, index: true },
    district: { type: String, trim: true, default: null },
    ward: { type: String, trim: true, default: null },
    address: { type: String, trim: true, default: null },

    // Canonical representative point (GeoJSON [lon, lat])
    location: { type: pointSchema, default: undefined },
    // Legacy field kept for backward compatibility with earlier records
    center: { type: pointSchema, default: undefined },
    // Optional real boundary (Polygon / MultiPolygon). Only VERIFIED/OFFICIAL boundaries may be used for "INSIDE".
    boundary: { type: boundarySchema, default: undefined },
    boundaryVerified: { type: Boolean, default: false },

    source: {
      type: String,
      enum: ['OPENSTREETMAP', 'OFFICIAL_GOVERNMENT', 'ADMIN_SURVEY', 'INSTITUTION', 'LEGACY_SEED', 'OTHER'],
      default: 'OTHER'
    },
    // Legacy field (pre-upgrade). Retained so old documents still load.
    dataSource: { type: String, trim: true },
    externalId: { type: String, trim: true, default: null }, // e.g. "way/363910319"
    externalPlaceId: { type: String, trim: true, sparse: true },
    license: { type: String, trim: true, default: null }, // e.g. "ODbL-1.0"
    attribution: { type: String, trim: true, default: null },
    importedAt: { type: Date, default: null },
    importBatch: { type: String, trim: true, default: null },
    osmTags: { type: mongoose.Schema.Types.Mixed, default: undefined },

    verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'UNVERIFIED', index: true },
    isVerified: { type: Boolean, default: false, index: true },
    verificationHistory: { type: [verificationEventSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true, collection: 'landmarks' }
);

export function buildSearchKeys(doc) {
  const raw = [doc.name, doc.officialName, ...(doc.aliases || [])].filter(Boolean);
  const keys = new Set();
  for (const r of raw) {
    const k = String(r)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (k) keys.add(k);
  }
  return [...keys];
}

landmarkSchema.pre('save', function () {
  // Keep `location` populated from legacy `center`
  if ((!this.location || !this.location.coordinates?.length) && this.center?.coordinates?.length === 2) {
    this.location = { type: 'Point', coordinates: [...this.center.coordinates] };
  }
  this.searchKeys = buildSearchKeys(this);
  // isVerified is derived; it can never be true for unverified/rejected records
  this.isVerified = ['VERIFIED', 'OFFICIAL'].includes(this.verificationStatus);
  if (!this.isVerified) this.boundaryVerified = false;
});

/** Returns the representative point as { latitude, longitude } or null. */
landmarkSchema.statics.pointOf = function pointOf(lm) {
  const c = lm?.location?.coordinates?.length === 2 ? lm.location.coordinates : lm?.center?.coordinates;
  if (!Array.isArray(c) || c.length !== 2) return null;
  return { latitude: c[1], longitude: c[0] };
};

// Geospatial indexes (2dsphere indexes skip documents without the field)
landmarkSchema.index({ location: '2dsphere' });
landmarkSchema.index({ boundary: '2dsphere' });
landmarkSchema.index({ center: '2dsphere' });
landmarkSchema.index({ externalId: 1 }, { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } });
landmarkSchema.index({ name: 'text', officialName: 'text', aliases: 'text' }, { weights: { name: 5, officialName: 4, aliases: 4 } });

export const Landmark = mongoose.model('Landmark', landmarkSchema);
