"""
Reusable Tanzania OpenStreetMap Geographic Landmark Importer.

Respects disk space, memory, and OSM ODbL attribution requirements.
Does NOT download the 674 MB Geofabrik Tanzania PBF unless explicitly requested;
supports:
  1. Importing targeted GeoJSON / JSON feature files (e.g. from Geofabrik extracts
     filtered with osmium, Overpass JSON, or tanzania_osm_landmarks.json).
  2. Querying Overpass API by bounding box for only required MTAAFIX public-service
     and administrative categories (never importing raw roads/buildings).

Usage:
  python geospatial/scripts/import_tanzania_osm.py --input geospatial/data/tanzania_osm_landmarks.json
  python geospatial/scripts/import_tanzania_osm.py --overpass-bbox -6.835,39.180,-6.755,39.260 --dry-run
"""

from __future__ import annotations

import argparse
import ctypes
import json
import os
import shutil
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT))

from geospatial.text_normalizer import build_search_keys  # noqa: E402

REQUIRED_OSM_FILTERS = [
    ('amenity', 'university'),
    ('amenity', 'college'),
    ('amenity', 'school'),
    ('amenity', 'hospital'),
    ('amenity', 'clinic'),
    ('amenity', 'police'),
    ('amenity', 'fire_station'),
    ('amenity', 'townhall'),
    ('man_made', 'water_works'),
    ('office', 'government'),
    ('boundary', 'administrative'),
    ('place', 'suburb'),
    ('place', 'neighbourhood'),
    ('place', 'ward'),
]


def check_system_resources(min_free_gb: float = 1.0, min_free_ram_mb: float = 256.0) -> Dict[str, Any]:
    """Assess disk space and physical RAM before downloading or processing datasets."""
    usage = shutil.disk_usage(str(PROJECT_ROOT))
    free_gb = round(usage.free / (1024 ** 3), 2)
    free_ram_mb: Optional[float] = None
    total_ram_mb: Optional[float] = None

    if os.name == 'nt':
        class MEMORYSTATUSEX(ctypes.Structure):
            _fields_ = [
                ('dwLength', ctypes.c_ulong),
                ('dwMemoryLoad', ctypes.c_ulong),
                ('ullTotalPhys', ctypes.c_ulonglong),
                ('ullAvailPhys', ctypes.c_ulonglong),
                ('ullTotalPageFile', ctypes.c_ulonglong),
                ('ullAvailPageFile', ctypes.c_ulonglong),
                ('ullTotalVirtual', ctypes.c_ulonglong),
                ('ullAvailVirtual', ctypes.c_ulonglong),
                ('ullAvailExtendedVirtual', ctypes.c_ulonglong),
            ]

        stat = MEMORYSTATUSEX()
        stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
            total_ram_mb = round(stat.ullTotalPhys / (1024 ** 2), 1)
            free_ram_mb = round(stat.ullAvailPhys / (1024 ** 2), 1)

    ok_disk = free_gb >= min_free_gb
    ok_ram = free_ram_mb is None or free_ram_mb >= min_free_ram_mb
    return {
        'freeDiskGb': free_gb,
        'totalRamMb': total_ram_mb,
        'freeRamMb': free_ram_mb,
        'sufficientForTargetedImport': ok_disk and ok_ram,
        'sufficientForFullGeofabrikPbf': free_gb >= 5.0 and (free_ram_mb is None or free_ram_mb >= 1024.0),
    }


def map_osm_tags_to_category(tags: Dict[str, str]) -> Optional[str]:
    amenity = (tags.get('amenity') or '').lower()
    place = (tags.get('place') or '').lower()
    office = (tags.get('office') or '').lower()
    man_made = (tags.get('man_made') or '').lower()
    boundary = (tags.get('boundary') or '').lower()

    if amenity in ('university', 'college'):
        return 'COLLEGE_UNIVERSITY'
    if amenity in ('school', 'kindergarten'):
        return 'SCHOOL'
    if amenity in ('hospital', 'clinic', 'doctors'):
        return 'HOSPITAL'
    if amenity == 'police':
        return 'POLICE_STATION'
    if amenity == 'fire_station':
        return 'FIRE_STATION'
    if amenity in ('townhall', 'courthouse', 'public_building') or office in ('government', 'administrative'):
        return 'GOVERNMENT'
    if man_made in ('water_works', 'water_tower', 'pumping_station') or amenity == 'drinking_water':
        return 'WATER_SERVICE'
    if place in ('suburb', 'neighbourhood', 'quarter', 'locality', 'village'):
        return 'NEIGHBORHOOD'
    if place == 'ward' or (boundary == 'administrative' and tags.get('admin_level') in ('8', '9')):
        return 'WARD'
    if boundary == 'administrative' and tags.get('admin_level') in ('4', '5', '6'):
        return 'ADMIN_BOUNDARY'
    return None


def valid_lon_lat(lon: Any, lat: Any) -> Optional[Tuple[float, float]]:
    try:
        lo = float(lon)
        la = float(lat)
    except (TypeError, ValueError):
        return None
    if not (-180.0 <= lo <= 180.0 and -90.0 <= la <= 90.0):
        return None
    if lo == 0.0 and la == 0.0:
        return None
    return (lo, la)


def convert_overpass_element(el: Dict[str, Any], batch_id: str) -> Optional[Dict[str, Any]]:
    tags = el.get('tags') or {}
    name = (tags.get('name') or tags.get('name:en') or tags.get('name:sw') or '').strip()
    if not name:
        return None
    category = map_osm_tags_to_category(tags)
    if not category:
        return None

    lat = el.get('lat') or (el.get('center') or {}).get('lat')
    lon = el.get('lon') or (el.get('center') or {}).get('lon')
    coords = valid_lon_lat(lon, lat)
    if not coords:
        return None

    aliases = []
    for k in ('short_name', 'alt_name', 'official_name', 'name:sw', 'name:en'):
        val = (tags.get(k) or '').strip()
        if val and val != name and val not in aliases:
            aliases.append(val)

    osm_type = el.get('type', 'node')
    external_id = f"{osm_type}/{el.get('id')}"
    doc: Dict[str, Any] = {
        'externalId': external_id,
        'name': name,
        'officialName': (tags.get('official_name') or name).strip(),
        'aliases': aliases,
        'category': category,
        'region': tags.get('addr:region') or tags.get('is_in:region') or None,
        'district': tags.get('addr:district') or tags.get('is_in:district') or None,
        'ward': tags.get('addr:ward') or tags.get('addr:suburb') or None,
        'address': tags.get('addr:full') or tags.get('addr:street') or None,
        'location': {'type': 'Point', 'coordinates': [coords[0], coords[1]]},
        'center': {'type': 'Point', 'coordinates': [coords[0], coords[1]]},
        'boundaryVerified': False,
        'source': 'OPENSTREETMAP',
        'verificationStatus': 'UNVERIFIED',
        'isVerified': False,
        'isActive': True,
        'license': 'ODbL-1.0',
        'attribution': '© OpenStreetMap contributors (ODbL)',
        'importedAt': datetime.now(timezone.utc),
        'importBatch': batch_id,
        'osmTags': tags,
    }
    doc['searchKeys'] = build_search_keys(doc)
    return doc


def fetch_overpass_bbox(bbox_str: str, timeout: int = 30) -> List[Dict[str, Any]]:
    """Query Overpass API for ONLY required institutional & administrative features in bbox (south,west,north,east)."""
    parts = [p.strip() for p in bbox_str.split(',')]
    if len(parts) != 4:
        raise ValueError('bbox must be south,west,north,east')
    s, w, n, e = [float(x) for x in parts]
    clauses = []
    for k, v in REQUIRED_OSM_FILTERS:
        clauses.append(f'  nwr["{k}"="{v}"]["name"]({s},{w},{n},{e});')
    ql = '[out:json][timeout:25];\n(\n' + '\n'.join(clauses) + '\n);\nout center tags;'
    req = urllib.request.Request(
        'https://overpass-api.de/api/interpreter',
        data=urllib.parse.urlencode({'data': ql}).encode('utf-8'),
        headers={'User-Agent': 'MTAAFIX-OSM-Importer/1.0', 'Content-Type': 'application/x-www-form-urlencoded'},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        payload = json.loads(resp.read().decode('utf-8'))
    batch_id = f"overpass_{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')}"
    out = []
    for el in payload.get('elements', []):
        doc = convert_overpass_element(el, batch_id)
        if doc:
            out.append(doc)
    return out


def load_json_file(path: Path) -> List[Dict[str, Any]]:
    data = json.loads(path.read_text(encoding='utf-8'))
    now = datetime.now(timezone.utc)
    batch_id = f"file_{path.stem}_{now.strftime('%Y%m%d')}"

    if isinstance(data, dict) and 'records' in data:
        records = data['records']
        for r in records:
            r.setdefault('license', data.get('license', 'ODbL-1.0'))
            r.setdefault('attribution', data.get('attribution', '© OpenStreetMap contributors'))
            r.setdefault('importedAt', now)
            r.setdefault('importBatch', batch_id)
            r['center'] = r.get('location') or r.get('center')
            r['searchKeys'] = build_search_keys(r)
        return records

    if isinstance(data, dict) and data.get('type') == 'FeatureCollection':
        records = []
        for feat in data.get('features', []):
            props = feat.get('properties') or {}
            geom = feat.get('geometry') or {}
            if geom.get('type') == 'Point' and len(geom.get('coordinates') or []) == 2:
                lon, lat = geom['coordinates']
                coords = valid_lon_lat(lon, lat)
                if coords and props.get('name'):
                    rec = {
                        'externalId': props.get('externalId') or props.get('@id') or props.get('id'),
                        'name': props['name'],
                        'officialName': props.get('officialName') or props['name'],
                        'aliases': props.get('aliases') or [],
                        'category': props.get('category') or map_osm_tags_to_category(props) or 'OTHER',
                        'region': props.get('region'),
                        'district': props.get('district'),
                        'ward': props.get('ward'),
                        'location': {'type': 'Point', 'coordinates': [coords[0], coords[1]]},
                        'center': {'type': 'Point', 'coordinates': [coords[0], coords[1]]},
                        'source': 'OPENSTREETMAP',
                        'verificationStatus': 'UNVERIFIED',
                        'isVerified': False,
                        'isActive': True,
                        'license': 'ODbL-1.0',
                        'attribution': '© OpenStreetMap contributors (ODbL)',
                        'importedAt': now,
                        'importBatch': batch_id,
                    }
                    rec['searchKeys'] = build_search_keys(rec)
                    records.append(rec)
        return records

    if isinstance(data, dict) and 'elements' in data:
        return [d for d in (convert_overpass_element(el, batch_id) for el in data['elements']) if d]

    raise ValueError(f'Unsupported JSON format in {path}')


def upsert_to_mongodb(records: List[Dict[str, Any]], mongo_uri: str, db_name: str) -> Dict[str, int]:
    try:
        from pymongo import MongoClient  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            'pymongo is required to write directly to MongoDB. Install pymongo or use `node src/seeders/index.js`.'
        ) from exc

    client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
    col = client[db_name]['landmarks']
    inserted = 0
    updated = 0
    for rec in records:
        rec = dict(rec)
        rec['updatedAt'] = datetime.now(timezone.utc)
        rec.setdefault('createdAt', rec['updatedAt'])
        filt = {'externalId': rec['externalId']} if rec.get('externalId') else {'name': rec['name']}
        res = col.update_one(filt, {'$set': rec}, upsert=True)
        if res.upserted_id is not None:
            inserted += 1
        elif res.modified_count:
            updated += 1
    return {'total': len(records), 'inserted': inserted, 'updated': updated}


def main() -> int:
    parser = argparse.ArgumentParser(description='MTAAFIX Tanzania OSM Landmark Importer')
    parser.add_argument('--input', type=Path, help='Path to JSON/GeoJSON/Overpass export file')
    parser.add_argument('--overpass-bbox', type=str, help='Targeted bbox: south,west,north,east')
    parser.add_argument('--mongo-uri', type=str, default=os.environ.get('MONGODB_URI', 'mongodb://127.0.0.1:27017/mtaafix'))
    parser.add_argument('--dry-run', action='store_true', help='Validate and summarize without writing to MongoDB')
    args = parser.parse_args()

    res_info = check_system_resources()
    print('[Resources]', json.dumps(res_info))
    if not res_info['sufficientForTargetedImport']:
        print('Insufficient disk/memory for import.', file=sys.stderr)
        return 1

    records: List[Dict[str, Any]] = []
    if args.input:
        records = load_json_file(args.input)
    elif args.overpass_bbox:
        records = fetch_overpass_bbox(args.overpass_bbox)
    else:
        default_file = PROJECT_ROOT / 'geospatial' / 'data' / 'tanzania_osm_landmarks.json'
        records = load_json_file(default_file)

    print(f'[Importer] Prepared {len(records)} Tanzania OSM/reference records (ODbL-1.0).')
    if args.dry_run:
        print('[Importer] Dry run complete. Sample:', json.dumps(records[:2], default=str))
        return 0

    db_name = args.mongo_uri.rstrip('/').split('/')[-1].split('?')[0] or 'mtaafix'
    summary = upsert_to_mongodb(records, args.mongo_uri, db_name)
    print('[Importer] MongoDB upsert complete:', json.dumps(summary))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
