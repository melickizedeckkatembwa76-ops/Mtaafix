import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Landmark, buildSearchKeys } from '../models/Landmark.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_PATH = path.resolve(__dirname, '../../geospatial/data/tanzania_osm_landmarks.json');

function loadDataset() {
  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  return JSON.parse(raw);
}

export const verifiedLandmarksData = (() => {
  try {
    return loadDataset().records || [];
  } catch {
    return [];
  }
})();

export async function seedLandmarks() {
  try {
    const dataset = loadDataset();
    const records = dataset.records || [];
    const now = new Date();

    for (const rec of records) {
      const payload = {
        ...rec,
        center: rec.location, // keep legacy field synced
        license: rec.license || dataset.license || 'ODbL-1.0',
        attribution: rec.attribution || dataset.attribution || '© OpenStreetMap contributors',
        importedAt: now,
        importBatch: 'tanzania_osm_reference_v2',
        searchKeys: buildSearchKeys(rec)
      };

      const filter = rec.externalId
        ? { $or: [{ externalId: rec.externalId }, { name: rec.name }] }
        : { name: rec.name };

      const existing = await Landmark.findOne(filter);
      if (existing) {
        Object.assign(existing, payload);
        await existing.save();
      } else {
        await Landmark.create(payload);
      }
    }

    // Also remove any legacy UDSM duplicate name variant if renamed
    logger.info(`[LandmarkSeeder] Successfully seeded ${records.length} Tanzania geographic landmarks`);
  } catch (err) {
    logger.error(`[LandmarkSeeder] Seeding error: ${err.message}`);
    throw err;
  }
}
