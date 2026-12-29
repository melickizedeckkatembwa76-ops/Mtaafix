/**
 * Local Node.js fallback for place ranking when the Python FastAPI ML service
 * is temporarily offline. Never invents coordinates; only scores real candidates.
 */

import { haversineMeters } from './coordinates.js';

export function normalizePlaceText(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const bigramsA = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      hits++;
    }
  }
  return (2 * hits) / (a.length + b.length - 2);
}

export function fallbackRankCandidates({ query, candidates = [], deviceLocation = null }) {
  const qNorm = normalizePlaceText(query);
  const qTokens = new Set(qNorm.split(' ').filter(Boolean));

  const seen = new Set();
  const deduped = [];
  for (const c of candidates) {
    const key = c.externalId || `${normalizePlaceText(c.name)}|${Number(c.latitude).toFixed(3)}|${Number(c.longitude).toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(c);
    }
  }

  const ranked = deduped.map((c) => {
    const names = [c.name, c.officialName, ...(c.aliases || [])].map(normalizePlaceText).filter(Boolean);
    const exactMatch = names.includes(qNorm) ? 1 : 0;
    const aliasExact = (c.aliases || []).some((a) => normalizePlaceText(a) === qNorm) ? 1 : 0;
    const fuzzy = names.reduce((best, n) => Math.max(best, diceSimilarity(qNorm, n)), 0);

    const adminHits =
      (qTokens.has(normalizePlaceText(c.ward)) ? 0.5 : 0) +
      (qTokens.has(normalizePlaceText(c.district)) ? 0.35 : 0) +
      (qTokens.has(normalizePlaceText(c.region)) ? 0.15 : 0);

    let distanceMeters = null;
    let prox = 0.5;
    if (deviceLocation?.latitude != null && deviceLocation?.longitude != null && c.latitude != null && c.longitude != null) {
      distanceMeters = Math.round(haversineMeters(deviceLocation.latitude, deviceLocation.longitude, c.latitude, c.longitude));
      prox = Math.exp(-(distanceMeters / 1000) / 15);
    }

    const verified = c.isVerified || ['VERIFIED', 'OFFICIAL'].includes(c.verificationStatus) ? 1 : 0;
    let score = 0.32 * exactMatch + 0.24 * aliasExact + 0.25 * fuzzy + 0.09 * Math.min(1, adminHits) + 0.05 * prox + 0.05 * verified;
    score = Number(Math.min(1, Math.max(0, score)).toFixed(4));

    const matchReasons = [];
    if (exactMatch) matchReasons.push('Exact canonical or alias match (fallback)');
    if (fuzzy >= 0.75 && !exactMatch) matchReasons.push(`Fuzzy text similarity (${Math.round(fuzzy * 100)}%)`);
    if (adminHits > 0) matchReasons.push('Administrative hierarchy match');
    if (verified) matchReasons.push('Verified database record');

    return {
      ...c,
      score,
      distanceMeters,
      matchReasons: matchReasons.length ? matchReasons : ['Node fallback relevance'],
      featureBreakdown: {
        exact_match: exactMatch,
        alias_match: aliasExact,
        fuzzy_similarity: Number(fuzzy.toFixed(4)),
        admin_context_match: Number(Math.min(1, adminHits).toFixed(4)),
        proximity_score: Number(prox.toFixed(4)),
        verification_bonus: verified
      }
    };
  });

  ranked.sort((a, b) => b.score - a.score || (b.isVerified ? 1 : 0) - (a.isVerified ? 1 : 0));

  let isAmbiguous = false;
  let ambiguityReason = null;
  if (ranked.length >= 2) {
    const [r1, r2] = ranked;
    const sep =
      r1.latitude != null && r2.latitude != null
        ? haversineMeters(r1.latitude, r1.longitude, r2.latitude, r2.longitude)
        : 999999;
    if (sep > 300 && r1.score - r2.score < 0.1) {
      isAmbiguous = true;
      ambiguityReason = `Multiple candidates match "${query}" (${r1.name} vs ${r2.name}); explicit selection recommended.`;
    }
  }

  return {
    query,
    normalizedQuery: qNorm,
    modelMode: 'NODE_FALLBACK',
    modelVersion: null,
    candidates: ranked,
    isAmbiguous,
    ambiguityReason,
    autoSelectAllowed: Boolean(ranked.length && !isAmbiguous && ranked[0].score >= 0.72)
  };
}
