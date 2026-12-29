/**
 * Tanzania administrative-name handling.
 *
 * ROOT-CAUSE NOTE: In OpenStreetMap, Photon and Nominatim, the `state` field for
 * Dar es Salaam is "Coastal Zone" — a multi-region ZONE that ALSO contains Pwani,
 * Morogoro and Tanga. Treating `state` as the region (as the previous code did)
 * makes Dar es Salaam and Morogoro indistinguishable. A zone name is therefore
 * NEVER used as a region; region is derived from ISO 3166-2 codes, verified
 * boundaries, or an exact region name, otherwise it is left null (unknown).
 */

export const TANZANIA_REGIONS = Object.freeze([
  'Arusha', 'Dar es Salaam', 'Dodoma', 'Geita', 'Iringa', 'Kagera', 'Katavi', 'Kigoma',
  'Kilimanjaro', 'Lindi', 'Manyara', 'Mara', 'Mbeya', 'Morogoro', 'Mtwara', 'Mwanza',
  'Njombe', 'Pemba North', 'Pemba South', 'Pwani', 'Rukwa', 'Ruvuma', 'Shinyanga', 'Simiyu',
  'Singida', 'Songwe', 'Tabora', 'Tanga', 'Zanzibar Central/South', 'Zanzibar North',
  'Zanzibar Urban/West'
]);

// ISO 3166-2:TZ subdivision codes
export const ISO_3166_2_TZ = Object.freeze({
  'TZ-01': 'Arusha', 'TZ-02': 'Dar es Salaam', 'TZ-03': 'Dodoma', 'TZ-04': 'Iringa',
  'TZ-05': 'Kagera', 'TZ-06': 'Pemba North', 'TZ-07': 'Zanzibar North', 'TZ-08': 'Kigoma',
  'TZ-09': 'Kilimanjaro', 'TZ-10': 'Pemba South', 'TZ-11': 'Zanzibar Central/South',
  'TZ-12': 'Lindi', 'TZ-13': 'Mara', 'TZ-14': 'Mbeya', 'TZ-15': 'Zanzibar Urban/West',
  'TZ-16': 'Morogoro', 'TZ-17': 'Mtwara', 'TZ-18': 'Mwanza', 'TZ-19': 'Pwani',
  'TZ-20': 'Rukwa', 'TZ-21': 'Ruvuma', 'TZ-22': 'Shinyanga', 'TZ-23': 'Singida',
  'TZ-24': 'Tabora', 'TZ-25': 'Tanga', 'TZ-26': 'Manyara', 'TZ-27': 'Geita',
  'TZ-28': 'Katavi', 'TZ-29': 'Njombe', 'TZ-30': 'Simiyu', 'TZ-31': 'Songwe'
});

// Multi-region zones that OSM exposes as `state`. These are NOT regions.
export const TANZANIA_ZONES = Object.freeze([
  'coastal zone', 'lake zone', 'northern zone', 'southern zone', 'southern highlands zone',
  'central zone', 'western zone', 'zanzibar zone', 'kanda ya pwani', 'kanda ya ziwa'
]);

const REGION_ALIASES = {
  'dar es salaam region': 'Dar es Salaam',
  'dar-es-salaam': 'Dar es Salaam',
  'dar es salam': 'Dar es Salaam',
  dsm: 'Dar es Salaam',
  coast: 'Pwani',
  'coast region': 'Pwani',
  'pwani region': 'Pwani',
  'mjini magharibi': 'Zanzibar Urban/West',
  'zanzibar urban west': 'Zanzibar Urban/West',
  'kaskazini unguja': 'Zanzibar North',
  'kusini unguja': 'Zanzibar Central/South',
  'kaskazini pemba': 'Pemba North',
  'kusini pemba': 'Pemba South'
};

const lower = (s) => (typeof s === 'string' ? s.trim().toLowerCase() : '');

export function isZoneName(name) {
  const l = lower(name);
  return !!l && (TANZANIA_ZONES.includes(l) || / zone$/.test(l));
}

/** Return the canonical region name for an exact region name/alias, or null. Zones -> null. */
export function canonicalRegion(name) {
  const l = lower(name);
  if (!l || isZoneName(l)) return null;
  if (REGION_ALIASES[l]) return REGION_ALIASES[l];
  const stripped = l.replace(/\s+region$/, '').replace(/^mkoa wa\s+/, '');
  const hit = TANZANIA_REGIONS.find((r) => r.toLowerCase() === stripped);
  return hit || REGION_ALIASES[stripped] || null;
}

export function normalizeDistrictName(name) {
  if (!name || typeof name !== 'string') return null;
  const cleaned = name
    .replace(/\bMunicipal(ity)?\b/gi, '')
    .replace(/\bDistrict\b/gi, '')
    .replace(/\bCouncil\b/gi, '')
    .replace(/\bCity\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || null;
}

/**
 * Derive { region, district, ward, locality, regionSource } from geocoder fields.
 * Accepts both Photon property names and Nominatim address names.
 */
export function deriveAdminHierarchy(fields = {}) {
  const iso = fields.iso3166lvl4 || fields['ISO3166-2-lvl4'] || null;
  let region = null;
  let regionSource = null;

  if (iso && ISO_3166_2_TZ[iso]) {
    region = ISO_3166_2_TZ[iso];
    regionSource = 'ISO_3166_2';
  }
  if (!region && fields.region) {
    region = canonicalRegion(fields.region);
    if (region) regionSource = 'REGION_FIELD';
  }
  if (!region && fields.state) {
    region = canonicalRegion(fields.state); // returns null for "Coastal Zone"
    if (region) regionSource = 'STATE_FIELD';
  }
  if (!region && fields.city) {
    region = canonicalRegion(fields.city); // e.g. city "Dar es Salaam" -> region Dar es Salaam
    if (region) regionSource = 'CITY_NAME';
  }

  const district = normalizeDistrictName(
    fields.cityDistrict || fields.city_district || fields.county || fields.stateDistrict || fields.state_district || null
  );
  const ward = fields.ward || fields.suburb || fields.district || fields.quarter || null;
  const locality = fields.locality || fields.neighbourhood || null;

  return {
    region,
    regionSource,
    zone: isZoneName(fields.state) ? fields.state : null,
    district,
    ward: ward || null,
    locality: locality || null
  };
}
