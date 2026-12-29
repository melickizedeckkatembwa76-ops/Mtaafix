"""
Text normalization, Swahili/English synonym expansion, and acronym matching
for Tanzanian places, schools, universities, and public-service facilities.
"""

from __future__ import annotations

import re
import unicodedata
from typing import Dict, List, Set

STOP_WORDS: Set[str] = {
    'of', 'the', 'and', 'in', 'at', 'for', 'to', 'ya', 'wa', 'cha', 'la', 'za', 'kwa', 'na', 'katika', 'es',
}

# Bilingual Swahili <-> English phrase and abbreviation expansions
PHRASE_REPLACEMENTS: List[tuple[str, str]] = [
    ('chuo cha taifa cha usafirishaji', 'national institute of transport'),
    ('chuo kikuu cha dar es salaam', 'university of dar es salaam'),
    ('chuo kikuu cha dodoma', 'university of dodoma'),
    ('chuo kikuu cha sokoine', 'sokoine university of agriculture'),
    ('shule ya sekondari', 'high school'),
    ('shule ya msingi', 'primary school'),
    ('hospitali ya taifa', 'national hospital'),
    ('hospitali ya rufaa', 'referral hospital'),
    ('kituo cha polisi', 'police station'),
    ('jeshi la zimamoto', 'fire station'),
    ('kituo cha zimamoto', 'fire station'),
    ('mamlaka ya maji', 'water authority'),
    ('halmashauri ya manispaa', 'municipal council'),
    ('chuo kikuu', 'university'),
    ('chuo cha', 'college'),
    ('kituo cha afya', 'health centre'),
    ('zahanati ya', 'dispensary'),
    ('zahanati', 'dispensary'),
    ('hospitali', 'hospital'),
    ('kata ya', 'ward'),
    ('wilaya ya', 'district'),
    ('mkoa wa', 'region'),
    ('mkoa', 'region'),
    ('wilaya', 'district'),
    ('mtaa wa', 'street'),
    ('barabara ya', 'road'),
    ('soko kuu la', 'central market'),
    ('soko la', 'market'),
    ('dsm', 'dar es salaam'),
]

TOKEN_ABBREVIATIONS: Dict[str, str] = {
    'sec': 'secondary',
    'sch': 'school',
    'hosp': 'hospital',
    'univ': 'university',
    'inst': 'institute',
    'natl': 'national',
    'gov': 'government',
    'govt': 'government',
    'muni': 'municipal',
    'rd': 'road',
    'st': 'street',
    'ave': 'avenue',
    'hq': 'headquarters',
}

# Category hints inferred from query text
CATEGORY_KEYWORDS: Dict[str, Set[str]] = {
    'COLLEGE_UNIVERSITY': {'university', 'college', 'institute', 'chuo', 'campus', 'nit', 'udsm', 'udom', 'sua'},
    'SCHOOL': {'school', 'high', 'secondary', 'primary', 'shule', 'sekondari', 'msingi', 'academy', 'loyola'},
    'HOSPITAL': {'hospital', 'clinic', 'dispensary', 'health', 'medical', 'hospitali', 'zahanati', 'afya', 'mnh'},
    'POLICE_STATION': {'police', 'polisi', 'station', 'kanda'},
    'FIRE_STATION': {'fire', 'rescue', 'zimamoto', 'uokoaji'},
    'WATER_SERVICE': {'water', 'dawasa', 'duwasa', 'maji'},
    'GOVERNMENT': {'government', 'ministry', 'council', 'municipal', 'bunge', 'serikali', 'halmashauri'},
    'WARD': {'ward', 'kata'},
    'NEIGHBORHOOD': {'mtaa', 'suburb', 'neighbourhood', 'neighborhood', 'street', 'market', 'soko'},
    'DISTRICT': {'district', 'wilaya'},
}


def strip_diacritics(text: str) -> str:
    norm = unicodedata.normalize('NFKD', text)
    return ''.join(ch for ch in norm if not unicodedata.combining(ch))


def normalize_text(text: str) -> str:
    """Lowercase, strip accents and punctuation, and collapse whitespace."""
    if not text:
        return ''
    cleaned = strip_diacritics(str(text)).lower()
    cleaned = re.sub(r'[^a-z0-9\s]', ' ', cleaned)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    return cleaned


def expand_bilingual_text(text: str) -> str:
    """Normalize text and expand common Swahili/English phrases and token abbreviations."""
    base = normalize_text(text)
    if not base:
        return ''

    expanded = f' {base} '
    for src, dst in PHRASE_REPLACEMENTS:
        pattern = f' {src} '
        if pattern in expanded:
            expanded = expanded.replace(pattern, f' {dst} ')
    expanded = re.sub(r'\bdar\b(?!\s+es\s+salaam)', 'dar es salaam', expanded)

    tokens = expanded.strip().split()
    out_tokens: List[str] = []
    for tok in tokens:
        out_tokens.append(TOKEN_ABBREVIATIONS.get(tok, tok))
    return ' '.join(out_tokens)


def significant_tokens(text: str) -> List[str]:
    norm = expand_bilingual_text(text)
    return [t for t in norm.split() if t and t not in STOP_WORDS]


def generate_acronym(text: str) -> str:
    """Generate lowercase initialism from significant words (e.g. National Institute of Transport -> nit)."""
    tokens = significant_tokens(text)
    if len(tokens) < 2:
        return ''
    # Ignore trailing parenthetical repeat or short numbers
    initials = [t[0] for t in tokens if t[0].isalpha()]
    return ''.join(initials) if len(initials) >= 2 else ''


def infer_query_categories(query: str) -> Set[str]:
    tokens = set(expand_bilingual_text(query).split())
    matched: Set[str] = set()
    for cat, kws in CATEGORY_KEYWORDS.items():
        if tokens & kws:
            matched.add(cat)
    return matched


def build_search_keys(doc: dict) -> List[str]:
    raw_names = [doc.get('name'), doc.get('officialName'), *(doc.get('aliases') or [])]
    keys: Set[str] = set()
    for r in raw_names:
        if not r:
            continue
        k = normalize_text(str(r))
        if k:
            keys.add(k)
        exp = expand_bilingual_text(str(r))
        if exp:
            keys.add(exp)
        acr = generate_acronym(str(r))
        if len(acr) >= 2:
            keys.add(acr)
    return sorted(keys)
