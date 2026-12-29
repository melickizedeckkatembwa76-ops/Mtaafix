import mongoose from 'mongoose';

/**
 * Generate a unique, human-readable tracking number.
 * Format: MTF-YYYY-XXXXXX (e.g. MTF-2026-000001)
 */
export async function generateTrackingNumber() {
  const currentYear = new Date().getFullYear();
  const Incident = mongoose.model('Incident');

  // Find the highest sequence number for this year
  const regex = new RegExp(`^MTF-${currentYear}-(\\d{6})$`);
  const lastIncident = await Incident.findOne({
    trackingNumber: { $regex: regex }
  }).sort({ createdAt: -1 });

  let nextSequence = 1;
  if (lastIncident && lastIncident.trackingNumber) {
    const match = lastIncident.trackingNumber.match(regex);
    if (match && match[1]) {
      nextSequence = parseInt(match[1], 10) + 1;
    }
  }

  const paddedSequence = String(nextSequence).padStart(6, '0');
  return `MTF-${currentYear}-${paddedSequence}`;
}
