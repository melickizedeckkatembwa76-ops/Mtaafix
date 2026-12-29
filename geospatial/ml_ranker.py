"""
Hybrid Machine Learning Candidate-Ranking & Continuous Learning Pipeline.

Uses scikit-learn (TfidfVectorizer char_wb n-grams + LogisticRegression) and joblib
when installed, with mathematically equivalent pure-Python fallbacks so the service
operates reliably in offline or constrained environments.

INVARIANT: This module ranks and scores real geographic candidates. It NEVER invents
or modifies latitude/longitude coordinates.
"""

from __future__ import annotations

import math
import pickle
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from geospatial.fuzzy_matcher import USING_RAPIDFUZZ, best_fuzzy_score
from geospatial.spatial_engine import deduplicate_candidates, extract_landmark_point, haversine_meters
from geospatial.text_normalizer import (
    expand_bilingual_text,
    generate_acronym,
    infer_query_categories,
    normalize_text,
    significant_tokens,
)

try:
    from sklearn.feature_extraction.text import TfidfVectorizer  # type: ignore
    from sklearn.linear_model import LogisticRegression  # type: ignore
    from sklearn.metrics.pairwise import cosine_similarity  # type: ignore

    USING_SKLEARN = True
except ImportError:
    USING_SKLEARN = False

try:
    import joblib  # type: ignore

    USING_JOBLIB = True
except ImportError:
    USING_JOBLIB = False


MODEL_DIR = Path(__file__).resolve().parent / 'data' / 'models'
LATEST_MODEL_META = MODEL_DIR / 'latest_model.json'

FEATURE_NAMES: List[str] = [
    'exact_match',
    'alias_match',
    'fuzzy_similarity',
    'tfidf_char_similarity',
    'admin_context_match',
    'proximity_score',
    'category_score',
    'source_quality',
    'verification_bonus',
]

COLD_START_WEIGHTS: Dict[str, float] = {
    'exact_match': 0.25,
    'alias_match': 0.20,
    'fuzzy_similarity': 0.20,
    'tfidf_char_similarity': 0.14,
    'admin_context_match': 0.08,
    'proximity_score': 0.05,
    'category_score': 0.03,
    'source_quality': 0.03,
    'verification_bonus': 0.02,
}

MIN_TRAINING_EXAMPLES = 20


def _char_wb_ngrams(text: str, min_n: int = 2, max_n: int = 4) -> Counter:
    counts: Counter = Counter()
    for word in text.split():
        padded = f' {word} '
        L = len(padded)
        for n in range(min_n, max_n + 1):
            if L < n:
                continue
            for i in range(L - n + 1):
                counts[padded[i : i + n]] += 1
    return counts


def compute_tfidf_char_similarities(query: str, candidate_texts: List[str]) -> List[float]:
    """Character n-gram (2..4, char_wb) TF-IDF cosine similarity between query and each candidate text."""
    if not query or not candidate_texts:
        return [0.0 for _ in candidate_texts]

    if USING_SKLEARN:
        corpus = [query, *candidate_texts]
        vec = TfidfVectorizer(analyzer='char_wb', ngram_range=(2, 4), sublinear_tf=True)
        try:
            mat = vec.fit_transform(corpus)
            sims = cosine_similarity(mat[0:1], mat[1:]).flatten()
            return [round(float(max(0.0, min(1.0, s))), 4) for s in sims]
        except ValueError:
            return [0.0 for _ in candidate_texts]

    # Pure-Python char_wb TF-IDF + cosine similarity
    docs = [_char_wb_ngrams(query)] + [_char_wb_ngrams(t) for t in candidate_texts]
    n_docs = len(docs)
    df: Counter = Counter()
    for d in docs:
        for term in d.keys():
            df[term] += 1

    def to_vec(tf_counts: Counter) -> Dict[str, float]:
        v: Dict[str, float] = {}
        norm_sq = 0.0
        for term, cnt in tf_counts.items():
            tf = 1.0 + math.log(cnt)
            idf = math.log((1.0 + n_docs) / (1.0 + df[term])) + 1.0
            w = tf * idf
            v[term] = w
            norm_sq += w * w
        norm = math.sqrt(norm_sq) or 1.0
        return {k: val / norm for k, val in v.items()}

    q_vec = to_vec(docs[0])
    out: List[float] = []
    for d in docs[1:]:
        c_vec = to_vec(d)
        dot = sum(q_vec[k] * c_vec[k] for k in q_vec.keys() & c_vec.keys())
        out.append(round(min(1.0, max(0.0, dot)), 4))
    return out


def _candidate_text_bundle(cand: Dict[str, Any]) -> Tuple[List[str], str]:
    raw_strings = [cand.get('name'), cand.get('officialName'), *(cand.get('aliases') or [])]
    norm_strings: List[str] = []
    seen = set()
    for s in raw_strings:
        if not s:
            continue
        for variant in (normalize_text(str(s)), expand_bilingual_text(str(s)), generate_acronym(str(s))):
            if variant and variant not in seen:
                seen.add(variant)
                norm_strings.append(variant)
    # Include admin words in combined TF-IDF document text for multi-word queries like "Mabibo Ubungo"
    admin_parts = [cand.get('ward'), cand.get('district'), cand.get('region')]
    admin_norm = ' '.join(normalize_text(p) for p in admin_parts if p)
    combined = ' '.join(norm_strings[:4]) + (f' {admin_norm}' if admin_norm else '')
    return norm_strings, combined.strip()


def extract_pair_features(
    query: str,
    candidate: Dict[str, Any],
    tfidf_sim: float,
    device_location: Optional[Dict[str, Any]] = None,
    admin_context: Optional[Dict[str, Any]] = None,
) -> Tuple[Dict[str, float], List[str], Optional[float]]:
    """Compute the 9 ranking features plus human-readable match reasons and optional distance."""
    q_norm = normalize_text(query)
    q_exp = expand_bilingual_text(query)
    q_tokens = set(significant_tokens(query))
    reasons: List[str] = []

    name_norm = normalize_text(candidate.get('name') or '')
    name_exp = expand_bilingual_text(candidate.get('name') or '')
    off_norm = normalize_text(candidate.get('officialName') or '')
    off_exp = expand_bilingual_text(candidate.get('officialName') or '')

    alias_norms = []
    for a in candidate.get('aliases') or []:
        alias_norms.extend([normalize_text(a), expand_bilingual_text(a)])
    for base in (candidate.get('name'), candidate.get('officialName')):
        acr = generate_acronym(base or '')
        if len(acr) >= 2:
            alias_norms.append(acr)
    alias_set = {a for a in alias_norms if a}

    # 1. Exact name match
    exact_match = 1.0 if q_norm and (q_norm in (name_norm, off_norm) or q_exp in (name_exp, off_exp)) else 0.0
    if exact_match == 1.0:
        reasons.append('Exact canonical name match')

    # 2. Alias / abbreviation match (e.g. NIT -> National Institute of Transport)
    alias_match = 0.0
    if q_norm and (q_norm in alias_set or q_exp in alias_set):
        alias_match = 1.0
        reasons.append('Exact verified alias / acronym match')
    elif q_norm and any(a.startswith(q_norm) or q_norm in a.split() for a in alias_set):
        alias_match = 0.65
        reasons.append('Partial alias match')

    # 3. Fuzzy similarity
    target_forms = list(dict.fromkeys([name_norm, name_exp, off_norm, off_exp, *alias_set]))
    fuzzy_sim = max(
        best_fuzzy_score(q_norm, target_forms),
        best_fuzzy_score(q_exp, target_forms),
    )
    if fuzzy_sim >= 0.80 and exact_match == 0.0:
        reasons.append(f'High fuzzy similarity ({round(fuzzy_sim * 100)}%)')

    if tfidf_sim >= 0.60:
        reasons.append(f'Character n-gram TF-IDF match ({round(tfidf_sim * 100)}%)')

    # 4. Administrative context match (both query tokens and explicit context)
    cand_ward = normalize_text(candidate.get('ward') or '')
    cand_district = normalize_text(candidate.get('district') or '')
    cand_region = normalize_text(candidate.get('region') or '')
    admin_hits = 0.0
    if q_tokens:
        if cand_ward and cand_ward in q_tokens:
            admin_hits += 0.45
            reasons.append(f'Matches ward "{candidate.get("ward")}"')
        if cand_district and cand_district in q_tokens:
            admin_hits += 0.35
            reasons.append(f'Matches district "{candidate.get("district")}"')
        if cand_region and any(tok in cand_region.split() for tok in q_tokens):
            admin_hits += 0.25
    if admin_context:
        if admin_context.get('district') and normalize_text(admin_context['district']) == cand_district:
            admin_hits += 0.25
        if admin_context.get('region') and normalize_text(admin_context['region']) == cand_region:
            admin_hits += 0.20
    admin_context_match = round(min(1.0, admin_hits), 4)

    # 5. Geographic proximity bias (only when device GPS is available)
    distance_m: Optional[float] = None
    proximity_score = 0.5
    if device_location and device_location.get('latitude') is not None and device_location.get('longitude') is not None:
        pt = extract_landmark_point(candidate)
        if pt:
            distance_m = round(
                haversine_meters(
                    float(device_location['latitude']),
                    float(device_location['longitude']),
                    pt[0],
                    pt[1],
                ),
                1,
            )
            dist_km = distance_m / 1000.0
            proximity_score = round(math.exp(-dist_km / 15.0), 4)
            if dist_km <= 5.0:
                reasons.append(f'Nearby ({dist_km:.1f} km from GPS)')

    # 6. Category intent alignment
    inferred_cats = infer_query_categories(query)
    cand_cat = (candidate.get('category') or 'OTHER').upper()
    if inferred_cats:
        category_score = 1.0 if cand_cat in inferred_cats else 0.15
        if cand_cat in inferred_cats:
            reasons.append(f'Category match ({cand_cat})')
    else:
        # Slightly prefer institutions/wards over arbitrary streets/shops on unspecific queries
        if cand_cat in ('COLLEGE_UNIVERSITY', 'SCHOOL', 'HOSPITAL', 'POLICE_STATION', 'FIRE_STATION', 'WATER_SERVICE', 'WARD', 'NEIGHBORHOOD'):
            category_score = 0.75
        else:
            category_score = 0.40

    # 7. Data source & verification quality
    src = (candidate.get('source') or '').upper()
    is_verified = bool(candidate.get('isVerified') or candidate.get('verificationStatus') in ('VERIFIED', 'OFFICIAL'))
    if src in ('OFFICIAL_GOVERNMENT', 'ADMIN_SURVEY', 'INSTITUTION') or (src == 'OPENSTREETMAP' and is_verified):
        source_quality = 1.0
    elif src in ('MONGODB', 'OPENSTREETMAP'):
        source_quality = 0.85
    else:
        source_quality = 0.65

    verification_bonus = 1.0 if is_verified else 0.0
    if is_verified:
        reasons.append('Verified database record')

    features = {
        'exact_match': exact_match,
        'alias_match': alias_match,
        'fuzzy_similarity': fuzzy_sim,
        'tfidf_char_similarity': tfidf_sim,
        'admin_context_match': admin_context_match,
        'proximity_score': proximity_score,
        'category_score': category_score,
        'source_quality': source_quality,
        'verification_bonus': verification_bonus,
    }
    return features, reasons, distance_m


def cold_start_score(features: Dict[str, float]) -> float:
    raw = sum(COLD_START_WEIGHTS[k] * features[k] for k in FEATURE_NAMES)
    # Gate purely non-matching nearby records so irrelevant items near GPS don't outrank real text matches
    text_signal = max(
        features['exact_match'],
        features['alias_match'],
        features['fuzzy_similarity'],
        features['tfidf_char_similarity'],
    )
    if text_signal < 0.25 and features['admin_context_match'] < 0.3:
        raw *= 0.35
    return round(min(1.0, max(0.0, raw)), 4)


class PlaceRankerEngine:
    """Loads deployed LogisticRegression model if validated, else uses transparent cold-start hybrid ranking."""

    def __init__(self) -> None:
        self.model: Any = None
        self.model_version: Optional[str] = None
        self.model_metrics: Optional[Dict[str, Any]] = None
        self.load_latest_model()

    def load_latest_model(self) -> None:
        import json

        if not LATEST_MODEL_META.exists():
            self.model = None
            self.model_version = None
            self.model_metrics = None
            return
        try:
            meta = json.loads(LATEST_MODEL_META.read_text(encoding='utf-8'))
            artifact_path = MODEL_DIR / meta['artifactFile']
            if artifact_path.exists():
                if USING_JOBLIB:
                    self.model = joblib.load(artifact_path)
                else:
                    with artifact_path.open('rb') as fh:
                        self.model = pickle.load(fh)
                self.model_version = meta.get('version')
                self.model_metrics = meta.get('evaluation')
        except Exception:
            self.model = None
            self.model_version = None
            self.model_metrics = None

    @property
    def mode(self) -> str:
        return 'TRAINED_LOGISTIC_REGRESSION' if self.model is not None else 'COLD_START_HYBRID'

    def _predict_trained(self, feat_vec: List[float]) -> float:
        if hasattr(self.model, 'predict_proba'):
            return float(self.model.predict_proba([feat_vec])[0][1])
        # Pure-Python logistic regression artifact dict
        weights = self.model['weights']
        bias = self.model['bias']
        z = bias + sum(w * x for w, x in zip(weights, feat_vec))
        return 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, z))))

    def rank_candidates(
        self,
        query: str,
        candidates: List[Dict[str, Any]],
        device_location: Optional[Dict[str, Any]] = None,
        admin_context: Optional[Dict[str, Any]] = None,
        deduplicate: bool = True,
    ) -> Dict[str, Any]:
        clean_q = expand_bilingual_text(query)
        if not candidates:
            return {
                'query': query,
                'normalizedQuery': clean_q,
                'modelMode': self.mode,
                'modelVersion': self.model_version,
                'candidates': [],
                'isAmbiguous': False,
                'ambiguityReason': None,
                'autoSelectAllowed': False,
            }

        pool = deduplicate_candidates(candidates) if deduplicate else list(candidates)
        bundles = [_candidate_text_bundle(c)[1] for c in pool]
        tfidf_scores = compute_tfidf_char_similarities(clean_q, bundles)

        ranked: List[Dict[str, Any]] = []
        for idx, cand in enumerate(pool):
            feats, reasons, dist_m = extract_pair_features(
                query=query,
                candidate=cand,
                tfidf_sim=tfidf_scores[idx],
                device_location=device_location,
                admin_context=admin_context,
            )
            cs_score = cold_start_score(feats)
            if self.model is not None:
                ml_prob = self._predict_trained([feats[k] for k in FEATURE_NAMES])
                # Blend ML probability with deterministic exact/alias guard so verified exact matches stay on top
                final_score = round(0.65 * ml_prob + 0.35 * cs_score, 4)
            else:
                final_score = cs_score

            # Preserve exact original geometry / coordinates; never fabricate
            pt = extract_landmark_point(cand)
            out = dict(cand)
            out['score'] = final_score
            out['coldStartScore'] = cs_score
            out['distanceMeters'] = dist_m
            out['featureBreakdown'] = feats
            out['matchReasons'] = reasons or ['Candidate text/location relevance']
            if pt:
                out['latitude'] = pt[0]
                out['longitude'] = pt[1]
            ranked.append(out)

        ranked.sort(
            key=lambda c: (
                c['score'],
                1 if c.get('isVerified') else 0,
                -(c['distanceMeters'] if c.get('distanceMeters') is not None else 1e9),
            ),
            reverse=True,
        )

        # Ambiguity detection: never auto-pick when multiple geographically distinct places compete
        is_ambiguous = False
        ambiguity_reason: Optional[str] = None
        if len(ranked) >= 2:
            top1, top2 = ranked[0], ranked[1]
            pt1, pt2 = extract_landmark_point(top1), extract_landmark_point(top2)
            sep_m = haversine_meters(pt1[0], pt1[1], pt2[0], pt2[1]) if (pt1 and pt2) else 999999.0
            score_gap = top1['score'] - top2['score']
            distinct_admin = (
                (top1.get('district') or '') != (top2.get('district') or '')
                or (top1.get('region') or '') != (top2.get('region') or '')
                or (top1.get('category') == 'WARD' and top2.get('category') in ('COLLEGE_UNIVERSITY', 'SCHOOL', 'HOSPITAL'))
            )
            if sep_m > 300.0 and (score_gap < 0.10 or (distinct_admin and top2['score'] >= 0.45)):
                is_ambiguous = True
                ambiguity_reason = (
                    f'Multiple distinct candidates match "{query}" '
                    f'({top1.get("name")} vs {top2.get("name")}); explicit user selection required.'
                )

        auto_select_allowed = bool(
            ranked
            and not is_ambiguous
            and (ranked[0]['featureBreakdown']['exact_match'] == 1.0 or ranked[0]['featureBreakdown']['alias_match'] == 1.0)
            and ranked[0]['score'] >= 0.72
        )

        return {
            'query': query,
            'normalizedQuery': clean_q,
            'modelMode': self.mode,
            'modelVersion': self.model_version,
            'engines': {'sklearn': USING_SKLEARN, 'rapidfuzz': USING_RAPIDFUZZ, 'joblib': USING_JOBLIB},
            'candidates': ranked,
            'isAmbiguous': is_ambiguous,
            'ambiguityReason': ambiguity_reason,
            'autoSelectAllowed': auto_select_allowed,
        }


def _evaluate_predictions(grouped_queries: Dict[str, List[Tuple[int, float]]]) -> Dict[str, float]:
    """Compute Precision@1, Recall@3, Top Candidate Accuracy, and False-Match Rate per query group."""
    total_q = 0
    hits_at_1 = 0
    hits_at_3 = 0
    false_matches = 0

    for _q, items in grouped_queries.items():
        if not any(label == 1 for label, _ in items):
            continue
        total_q += 1
        ordered = sorted(items, key=lambda x: x[1], reverse=True)
        if ordered[0][0] == 1:
            hits_at_1 += 1
        else:
            false_matches += 1
        if any(lbl == 1 for lbl, _ in ordered[:3]):
            hits_at_3 += 1

    if total_q == 0:
        return {'evaluatedQueries': 0, 'precisionAt1': 0.0, 'recallAt3': 0.0, 'topCandidateAccuracy': 0.0, 'falseMatchRate': 1.0}

    p1 = round(hits_at_1 / total_q, 4)
    r3 = round(hits_at_3 / total_q, 4)
    fmr = round(false_matches / total_q, 4)
    return {
        'evaluatedQueries': total_q,
        'precisionAt1': p1,
        'recallAt3': r3,
        'topCandidateAccuracy': p1,
        'falseMatchRate': fmr,
    }


def _fit_pure_python_logreg(X: List[List[float]], y: List[int], epochs: int = 350, lr: float = 0.25, l2: float = 0.01) -> Dict[str, Any]:
    d = len(FEATURE_NAMES)
    w = [COLD_START_WEIGHTS[k] for k in FEATURE_NAMES]
    b = -1.5
    n = max(1, len(X))
    for _ in range(epochs):
        gw = [0.0] * d
        gb = 0.0
        for xi, yi in zip(X, y):
            z = b + sum(wj * xj for wj, xj in zip(w, xi))
            p = 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, z))))
            err = p - yi
            gb += err
            for j in range(d):
                gw[j] += err * xi[j]
        for j in range(d):
            w[j] -= lr * ((gw[j] / n) + l2 * w[j])
        b -= lr * (gb / n)
    return {'type': 'pure_python_logreg', 'weights': w, 'bias': b}


def train_and_evaluate(
    examples: List[Dict[str, Any]],
    min_examples: int = MIN_TRAINING_EXAMPLES,
    save_artifact: bool = True,
) -> Dict[str, Any]:
    """
    Offline training & validation pipeline.
    Each example has:
      { "query": str, "candidate": {...}, "label": 1|0, "deviceLocation": {...}|None }
    Only deploys a model artifact if:
      1) len(examples) >= min_examples and both classes (1 and 0) are represented, AND
      2) Trained model meets or exceeds baseline Precision@1 and <= baseline False-Match Rate on held-out queries.
    """
    import json

    if len(examples) < min_examples:
        return {
            'status': 'INSUFFICIENT_DATA',
            'trained': False,
            'deployed': False,
            'reason': f'Need at least {min_examples} labeled examples (received {len(examples)}); keeping cold-start hybrid ranker.',
            'exampleCount': len(examples),
            'modelMode': 'COLD_START_HYBRID',
        }

    # Build feature matrix grouped by query string for leakage-free held-out evaluation
    queries_order = list(dict.fromkeys(normalize_text(ex['query']) for ex in examples if ex.get('query')))
    if len(queries_order) < 4:
        return {
            'status': 'INSUFFICIENT_QUERY_DIVERSITY',
            'trained': False,
            'deployed': False,
            'reason': 'Need at least 4 distinct labeled queries to perform held-out evaluation.',
            'exampleCount': len(examples),
            'modelMode': 'COLD_START_HYBRID',
        }

    # Group TF-IDF across candidate names per example
    q_texts = [expand_bilingual_text(ex['query']) for ex in examples]
    c_texts = [_candidate_text_bundle(ex['candidate'])[1] for ex in examples]
    tfidfs = [compute_tfidf_char_similarities(qt, [ct])[0] for qt, ct in zip(q_texts, c_texts)]

    rows: List[Tuple[str, List[float], float, int]] = []
    for idx, ex in enumerate(examples):
        feats, _, _ = extract_pair_features(
            query=ex['query'],
            candidate=ex['candidate'],
            tfidf_sim=tfidfs[idx],
            device_location=ex.get('deviceLocation'),
        )
        vec = [feats[k] for k in FEATURE_NAMES]
        rows.append((normalize_text(ex['query']), vec, cold_start_score(feats), int(ex['label'])))

    # Deterministic 75/25 split by query
    val_queries = set(queries_order[3::4]) or {queries_order[-1]}
    train_rows = [r for r in rows if r[0] not in val_queries]
    val_rows = [r for r in rows if r[0] in val_queries]

    X_train = [r[1] for r in train_rows]
    y_train = [r[3] for r in train_rows]
    if len(set(y_train)) < 2:
        return {
            'status': 'SINGLE_CLASS_DATA',
            'trained': False,
            'deployed': False,
            'reason': 'Training split requires both positive (1) and negative (0) examples.',
            'exampleCount': len(examples),
            'modelMode': 'COLD_START_HYBRID',
        }

    if USING_SKLEARN:
        clf = LogisticRegression(C=1.5, max_iter=500, random_state=42)
        clf.fit(X_train, y_train)
        model_obj: Any = clf
        predict_fn = lambda vec: float(clf.predict_proba([vec])[0][1])
    else:
        model_obj = _fit_pure_python_logreg(X_train, y_train)
        predict_fn = lambda vec: 1.0 / (
            1.0 + math.exp(-max(-30.0, min(30.0, model_obj['bias'] + sum(w * x for w, x in zip(model_obj['weights'], vec)))))
        )

    baseline_grouped: Dict[str, List[Tuple[int, float]]] = {}
    trained_grouped: Dict[str, List[Tuple[int, float]]] = {}
    for q_key, vec, cs_score, lbl in val_rows:
        baseline_grouped.setdefault(q_key, []).append((lbl, cs_score))
        trained_grouped.setdefault(q_key, []).append((lbl, predict_fn(vec)))

    baseline_eval = _evaluate_predictions(baseline_grouped)
    trained_eval = _evaluate_predictions(trained_grouped)

    beats_or_matches = (
        trained_eval['evaluatedQueries'] > 0
        and trained_eval['precisionAt1'] >= baseline_eval['precisionAt1']
        and trained_eval['recallAt3'] >= baseline_eval['recallAt3']
        and trained_eval['falseMatchRate'] <= baseline_eval['falseMatchRate']
    )

    version = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    artifact_file = f'place_ranker_v{version}.joblib'
    deployed = False

    if beats_or_matches and save_artifact:
        MODEL_DIR.mkdir(parents=True, exist_ok=True)
        artifact_path = MODEL_DIR / artifact_file
        if USING_JOBLIB:
            joblib.dump(model_obj, artifact_path)
        else:
            with artifact_path.open('wb') as fh:
                pickle.dump(model_obj, fh)
        meta = {
            'version': version,
            'artifactFile': artifact_file,
            'trainedAt': datetime.now(timezone.utc).isoformat(),
            'exampleCount': len(examples),
            'trainCount': len(train_rows),
            'valCount': len(val_rows),
            'evaluation': trained_eval,
            'baselineEvaluation': baseline_eval,
            'usingSklearn': USING_SKLEARN,
            'usingJoblib': USING_JOBLIB,
        }
        LATEST_MODEL_META.write_text(json.dumps(meta, indent=2), encoding='utf-8')
        deployed = True

    return {
        'status': 'DEPLOYED' if deployed else ('VALIDATED_NOT_DEPLOYED' if beats_or_matches else 'REJECTED_BELOW_BASELINE'),
        'trained': True,
        'deployed': deployed,
        'version': version if deployed else None,
        'exampleCount': len(examples),
        'trainCount': len(train_rows),
        'valCount': len(val_rows),
        'baselineEvaluation': baseline_eval,
        'trainedEvaluation': trained_eval,
        'modelMode': 'TRAINED_LOGISTIC_REGRESSION' if deployed else 'COLD_START_HYBRID',
    }
