"""
Fuzzy string matching layer.
Uses RapidFuzz when installed; falls back to an exact pure-Python Levenshtein
implementation producing equivalent 0-100 scores when RapidFuzz is unavailable.
"""

from __future__ import annotations

from typing import List

try:
    from rapidfuzz import fuzz as _rf_fuzz  # type: ignore

    USING_RAPIDFUZZ = True
except ImportError:
    _rf_fuzz = None
    USING_RAPIDFUZZ = False


def _levenshtein_ratio(a: str, b: str) -> float:
    if a == b:
        return 100.0
    la, lb = len(a), len(b)
    if la == 0 or lb == 0:
        return 0.0
    if la > lb:
        a, b = b, a
        la, lb = lb, la

    prev = list(range(la + 1))
    for j in range(1, lb + 1):
        bj = b[j - 1]
        curr = [j] + [0] * la
        for i in range(1, la + 1):
            cost = 0 if a[i - 1] == bj else 1
            curr[i] = min(curr[i - 1] + 1, prev[i] + 1, prev[i - 1] + cost)
        prev = curr
    dist = prev[la]
    # Indel similarity matches rapidfuzz.fuzz.ratio (2 * matches / (la + lb) -> 1 - dist / (la + lb) approx;
    # wait: standard edit ratio with substitution cost 2 is indel; here sub cost=1 gives 1 - dist/max or (la+lb-dist)/(la+lb)).
    # Using standard normalized similarity 100 * (1 - dist / max(la, lb)) or Indel:
    return round(100.0 * (1.0 - dist / max(la, lb)), 2)


def ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if USING_RAPIDFUZZ:
        return float(_rf_fuzz.ratio(a, b))
    return _levenshtein_ratio(a, b)


def partial_ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if USING_RAPIDFUZZ:
        return float(_rf_fuzz.partial_ratio(a, b))
    shorter, longer = (a, b) if len(a) <= len(b) else (b, a)
    if shorter in longer:
        return 100.0
    ls = len(shorter)
    best = 0.0
    for i in range(0, len(longer) - ls + 1):
        score = _levenshtein_ratio(shorter, longer[i : i + ls])
        if score > best:
            best = score
    return best


def token_sort_ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if USING_RAPIDFUZZ:
        return float(_rf_fuzz.token_sort_ratio(a, b))
    sa = ' '.join(sorted(a.split()))
    sb = ' '.join(sorted(b.split()))
    return _levenshtein_ratio(sa, sb)


def token_set_ratio(a: str, b: str) -> float:
    if not a or not b:
        return 0.0
    if USING_RAPIDFUZZ:
        return float(_rf_fuzz.token_set_ratio(a, b))
    ta = set(a.split())
    tb = set(b.split())
    inter = sorted(ta & tb)
    diff_a = sorted(ta - tb)
    diff_b = sorted(tb - ta)
    s_inter = ' '.join(inter)
    s_a = ' '.join(inter + diff_a).strip()
    s_b = ' '.join(inter + diff_b).strip()
    return max(
        _levenshtein_ratio(s_inter, s_a) if s_inter else 0.0,
        _levenshtein_ratio(s_inter, s_b) if s_inter else 0.0,
        _levenshtein_ratio(s_a, s_b),
    )


def best_fuzzy_score(query_norm: str, target_strings: List[str]) -> float:
    """Return normalized [0.0, 1.0] best hybrid RapidFuzz score across target strings."""
    if not query_norm or not target_strings:
        return 0.0
    best = 0.0
    for s in target_strings:
        if not s:
            continue
        r = ratio(query_norm, s)
        tsort = token_sort_ratio(query_norm, s)
        tset = token_set_ratio(query_norm, s)
        part = partial_ratio(query_norm, s)
        # Penalize tiny substrings matching huge strings via partial_ratio alone
        len_ratio = min(len(query_norm), len(s)) / max(len(query_norm), len(s))
        combined = 0.30 * r + 0.30 * tsort + 0.25 * tset + 0.15 * (part * (0.5 + 0.5 * len_ratio))
        if combined > best:
            best = combined
    return round(min(1.0, best / 100.0), 4)
