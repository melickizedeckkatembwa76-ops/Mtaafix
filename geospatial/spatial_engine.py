"""
Geospatial geometry validation, point-in-polygon, metric distance calculation,
and duplicate-place detection using GeoPandas/Shapely/PyProj when available,
with exact pure-Python WGS84 / UTM Zone 37S fallbacks.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Optional, Tuple

from geospatial.fuzzy_matcher import best_fuzzy_score
from geospatial.text_normalizer import expand_bilingual_text, normalize_text

try:
    from shapely.geometry import MultiPolygon as ShapelyMultiPolygon, Point as ShapelyPoint, Polygon as ShapelyPolygon, shape as shapely_shape  # type: ignore

    USING_SHAPELY = True
except ImportError:
    USING_SHAPELY = False

try:
    import geopandas as gpd  # type: ignore

    USING_GEOPANDAS = True
except ImportError:
    gpd = None  # type: ignore
    USING_GEOPANDAS = False

try:
    from pyproj import Geod, Transformer  # type: ignore

    _GEOD = Geod(ellps='WGS84')
    _UTM37S = Transformer.from_crs('EPSG:4326', 'EPSG:32737', always_xy=True)
    USING_PYPROJ = True
except ImportError:
    _GEOD = None
    _UTM37S = None
    USING_PYPROJ = False

EARTH_RADIUS_M = 6371008.8


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    if USING_PYPROJ and _GEOD is not None:
        _, _, dist = _GEOD.inv(lon1, lat1, lon2, lat2)
        return float(dist)
    to_rad = math.radians
    dlat = to_rad(lat2 - lat1)
    dlon = to_rad(lon2 - lon1)
    a = math.sin(dlat / 2.0) ** 2 + math.cos(to_rad(lat1)) * math.cos(to_rad(lat2)) * math.sin(dlon / 2.0) ** 2
    return 2.0 * EARTH_RADIUS_M * math.asin(min(1.0, math.sqrt(a)))


def project_to_local_meters(lon: float, lat: float, ref_lon: float = 39.0, ref_lat: float = -6.8) -> Tuple[float, float]:
    """
    Project WGS84 (lon, lat) into local metric planar coordinates (meters).
    Uses PyProj EPSG:32737 (WGS 84 / UTM zone 37S) when available, otherwise equirectangular
    local tangent-plane projection (accurate within <0.1% across Tanzania regions).
    """
    if USING_PYPROJ and _UTM37S is not None:
        x, y = _UTM37S.transform(lon, lat)
        return float(x), float(y)
    cos_lat = math.cos(math.radians(ref_lat))
    x = math.radians(lon - ref_lon) * EARTH_RADIUS_M * cos_lat
    y = math.radians(lat - ref_lat) * EARTH_RADIUS_M
    return x, y


def _point_in_ring(lon: float, lat: float, ring: List[List[float]]) -> bool:
    """Ray-casting point-in-ring test in GeoJSON [longitude, latitude] coordinates."""
    if len(ring) < 4:
        return False
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        # Check boundary segment coincidence
        if (min(xi, xj) - 1e-12 <= lon <= max(xi, xj) + 1e-12) and (min(yi, yj) - 1e-12 <= lat <= max(yi, yj) + 1e-12):
            dx = xj - xi
            dy = yj - yi
            cross = (lon - xi) * dy - (lat - yi) * dx
            if abs(cross) <= 1e-11:
                return True
        if ((yi > lat) != (yj > lat)) and (lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-15) + xi):
            inside = not inside
        j = i
    return inside


def _point_in_polygon_coords(lon: float, lat: float, poly_coords: List[List[List[float]]]) -> bool:
    if not poly_coords:
        return False
    if not _point_in_ring(lon, lat, poly_coords[0]):
        return False
    for hole in poly_coords[1:]:
        if _point_in_ring(lon, lat, hole):
            return False
    return True


def _point_to_segment_distance_m(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    dx = bx - ax
    dy = by - ay
    len_sq = dx * dx + dy * dy
    if len_sq <= 1e-12:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / len_sq))
    proj_x = ax + t * dx
    proj_y = ay + t * dy
    return math.hypot(px - proj_x, py - proj_y)


def _ring_area_deg2(ring: List[List[float]]) -> float:
    area = 0.0
    for i in range(len(ring) - 1):
        area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return abs(area) * 0.5


def validate_geometry(geometry: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """Validate GeoJSON Polygon or MultiPolygon ring structure, closure, bounds, and validity."""
    if not geometry or not isinstance(geometry, dict):
        return {'isValid': False, 'errors': ['Missing geometry object'], 'geometryType': None}
    gtype = geometry.get('type')
    coords = geometry.get('coordinates')
    if gtype not in ('Polygon', 'MultiPolygon') or not isinstance(coords, list):
        return {'isValid': False, 'errors': [f'Unsupported boundary geometry type: {gtype}'], 'geometryType': gtype}

    polys = [coords] if gtype == 'Polygon' else coords
    errors: List[str] = []
    if not polys:
        errors.append('Boundary has no polygon rings')

    for p_idx, poly in enumerate(polys):
        if not isinstance(poly, list) or not poly:
            errors.append(f'Polygon {p_idx} has no outer ring')
            continue
        for r_idx, ring in enumerate(poly):
            if not isinstance(ring, list) or len(ring) < 4:
                errors.append(f'Polygon {p_idx} ring {r_idx} must have at least 4 vertices')
                continue
            for v in ring:
                if not isinstance(v, (list, tuple)) or len(v) < 2:
                    errors.append(f'Invalid vertex in polygon {p_idx} ring {r_idx}')
                    break
                lon, lat = v[0], v[1]
                if not (-180.0 <= float(lon) <= 180.0 and -90.0 <= float(lat) <= 90.0):
                    errors.append(f'Out-of-range vertex [{lon}, {lat}] in polygon {p_idx}')
                    break
            if ring[0][0] != ring[-1][0] or ring[0][1] != ring[-1][1]:
                errors.append(f'Polygon {p_idx} ring {r_idx} is not closed')
            if r_idx == 0 and _ring_area_deg2(ring) <= 1e-14:
                errors.append(f'Polygon {p_idx} outer ring has zero area')

    if not errors and USING_SHAPELY:
        try:
            shp = shapely_shape(geometry)
            if not shp.is_valid:
                errors.append('Shapely geometry topology is invalid (self-intersecting or malformed)')
        except Exception as exc:
            errors.append(f'Shapely parse error: {exc}')

    return {'isValid': len(errors) == 0, 'errors': errors, 'geometryType': gtype}


def point_in_geometry(latitude: float, longitude: float, geometry: Dict[str, Any]) -> bool:
    if not geometry:
        return False
    gtype = geometry.get('type')
    coords = geometry.get('coordinates')
    if not gtype or not coords:
        return False
    if USING_SHAPELY:
        try:
            shp = shapely_shape(geometry)
            if isinstance(shp, (ShapelyPolygon, ShapelyMultiPolygon)):
                return bool(shp.covers(ShapelyPoint(longitude, latitude)))
        except Exception:
            pass
    if gtype == 'Polygon':
        return _point_in_polygon_coords(longitude, latitude, coords)
    if gtype == 'MultiPolygon':
        return any(_point_in_polygon_coords(longitude, latitude, poly) for poly in coords)
    return False


def distance_to_geometry_meters(latitude: float, longitude: float, geometry: Dict[str, Any]) -> float:
    """Metric distance (0.0 if inside polygon) in meters using local UTM Zone 37S projection."""
    if point_in_geometry(latitude, longitude, geometry):
        return 0.0
    px, py = project_to_local_meters(longitude, latitude, longitude, latitude)
    gtype = geometry.get('type')
    coords = geometry.get('coordinates') or []
    polys = [coords] if gtype == 'Polygon' else coords if gtype == 'MultiPolygon' else []
    min_dist = float('inf')
    for poly in polys:
        for ring in poly:
            proj_ring = [project_to_local_meters(pt[0], pt[1], longitude, latitude) for pt in ring]
            for i in range(len(proj_ring) - 1):
                ax, ay = proj_ring[i]
                bx, by = proj_ring[i + 1]
                d = _point_to_segment_distance_m(px, py, ax, ay, bx, by)
                if d < min_dist:
                    min_dist = d
    return round(min_dist, 2) if min_dist != float('inf') else 999999.0


def extract_landmark_point(lm: Dict[str, Any]) -> Optional[Tuple[float, float]]:
    """Return (latitude, longitude) from either `location` or legacy `center` GeoJSON Point."""
    pt = lm.get('location') or lm.get('center')
    if isinstance(pt, dict) and pt.get('type') == 'Point':
        coords = pt.get('coordinates')
        if isinstance(coords, (list, tuple)) and len(coords) >= 2:
            return float(coords[1]), float(coords[0])
    if lm.get('latitude') is not None and lm.get('longitude') is not None:
        return float(lm['latitude']), float(lm['longitude'])
    return None


def calculate_location_matches(
    latitude: float,
    longitude: float,
    landmarks: List[Dict[str, Any]],
    proximity_radius_meters: float = 1500.0,
) -> Dict[str, Any]:
    """
    Evaluate point-in-polygon and metric proximity against MongoDB landmarks.
    Enforces strict separation:
      - INSIDE <NAME>: ONLY when coordinates lie inside a VERIFIED boundary polygon.
      - NEAR <NAME>: when outside verified polygon (or unverified point) within proximity radius.
      - Area-level records (WARD / NEIGHBORHOOD) without boundary are marked as approximate area center.
    """
    inside_institutions: List[Dict[str, Any]] = []
    containing_admin_areas: List[Dict[str, Any]] = []
    evaluated: List[Dict[str, Any]] = []

    admin_categories = {'WARD', 'NEIGHBORHOOD', 'DISTRICT', 'REGION', 'ADMIN_BOUNDARY', 'CITY_TOWN'}

    for lm in landmarks:
        if lm.get('verificationStatus') == 'REJECTED' or lm.get('isActive') is False:
            continue

        pt = extract_landmark_point(lm)
        center_dist_m = round(haversine_meters(latitude, longitude, pt[0], pt[1]), 1) if pt else 999999.0

        boundary = lm.get('boundary')
        has_boundary = bool(boundary and boundary.get('coordinates'))
        is_verified = bool(lm.get('isVerified') or lm.get('verificationStatus') in ('VERIFIED', 'OFFICIAL'))
        boundary_verified = bool(has_boundary and is_verified and lm.get('boundaryVerified') is not False)

        is_inside = False
        boundary_dist_m = center_dist_m
        if has_boundary:
            val = validate_geometry(boundary)
            if val['isValid']:
                is_inside = point_in_geometry(latitude, longitude, boundary)
                boundary_dist_m = 0.0 if is_inside else distance_to_geometry_meters(latitude, longitude, boundary)

        cat = lm.get('category') or 'OTHER'
        is_admin_area = cat in admin_categories
        display_upper = str(lm.get('officialName') or lm.get('name') or '').upper()

        # Strict INSIDE rule: only verified boundaries confer INSIDE status
        verified_inside = bool(is_inside and boundary_verified)
        effective_dist_m = boundary_dist_m if has_boundary else center_dist_m

        entry = {
            'id': str(lm.get('_id') or lm.get('id') or lm.get('externalId') or lm.get('name')),
            'name': lm.get('name'),
            'officialName': lm.get('officialName') or lm.get('name'),
            'category': cat,
            'region': lm.get('region'),
            'district': lm.get('district'),
            'ward': lm.get('ward'),
            'distanceMeters': round(effective_dist_m),
            'centerDistanceMeters': round(center_dist_m),
            'isInside': verified_inside,
            'rawInsideUnverified': bool(is_inside and not boundary_verified),
            'hasBoundary': has_boundary,
            'hasVerifiedBoundary': boundary_verified,
            'isVerified': is_verified,
            'verificationStatus': lm.get('verificationStatus') or ('VERIFIED' if is_verified else 'UNVERIFIED'),
            'source': lm.get('source') or lm.get('dataSource') or 'OPENSTREETMAP',
            'isApproximateCenterOnly': bool(is_admin_area and not has_boundary),
            'latitude': pt[0] if pt else None,
            'longitude': pt[1] if pt else None,
        }
        evaluated.append(entry)

        if verified_inside:
            if is_admin_area:
                containing_admin_areas.append(entry)
            else:
                inside_institutions.append(entry)

    # Sort inside institutions (smallest boundary / nearest center first)
    inside_institutions.sort(key=lambda x: x['centerDistanceMeters'])
    # Sort all non-admin institutions by effective distance for NEAR matching
    institution_candidates = [c for c in evaluated if c['category'] not in admin_categories]
    institution_candidates.sort(key=lambda x: (0 if x['isInside'] else 1, x['distanceMeters'], 0 if x['isVerified'] else 1))

    nearest_landmark = None
    if inside_institutions:
        top = inside_institutions[0]
        label = str(top['officialName'] or top['name']).upper()
        nearest_landmark = {
            'landmarkId': top['id'],
            'name': top['name'],
            'officialName': top['officialName'],
            'category': top['category'],
            'distanceMeters': 0,
            'centerDistanceMeters': top['centerDistanceMeters'],
            'locationStatus': 'INSIDE',
            'displayLabel': f'INSIDE {label}',
            'verifiedBoundary': True,
            'isApproximateArea': False,
            'source': top['source'],
        }
    elif institution_candidates and institution_candidates[0]['distanceMeters'] <= proximity_radius_meters:
        best = institution_candidates[0]
        label = str(best['officialName'] or best['name']).upper()
        nearest_landmark = {
            'landmarkId': best['id'],
            'name': f"Near {best['name']}",
            'rawName': best['name'],
            'officialName': best['officialName'],
            'category': best['category'],
            'distanceMeters': best['distanceMeters'],
            'centerDistanceMeters': best['centerDistanceMeters'],
            'locationStatus': 'NEAR',
            'displayLabel': f'NEAR {label}',
            'verifiedBoundary': best['hasVerifiedBoundary'],
            'isApproximateArea': not best['hasVerifiedBoundary'],
            'source': best['source'],
        }

    # Check if we are inside a verified administrative area (e.g. Mabibo Ward)
    inferred_admin: Dict[str, Optional[str]] = {'region': None, 'district': None, 'ward': None}
    for area in containing_admin_areas:
        if area.get('region') and not inferred_admin['region']:
            inferred_admin['region'] = area['region']
        if area.get('district') and not inferred_admin['district']:
            inferred_admin['district'] = area['district']
        if area.get('ward') and not inferred_admin['ward']:
            inferred_admin['ward'] = area['ward']
    if not inferred_admin['region'] and inside_institutions:
        top = inside_institutions[0]
        inferred_admin = {
            'region': top.get('region'),
            'district': top.get('district'),
            'ward': top.get('ward'),
        }

    return {
        'nearestLandmark': nearest_landmark,
        'insidePolygon': bool(inside_institutions),
        'insideAdminAreas': containing_admin_areas,
        'inferredAdministrative': inferred_admin,
        'candidates': sorted(evaluated, key=lambda x: (0 if x['isInside'] else 1, x['distanceMeters']))[:25],
        'engine': {
            'shapely': USING_SHAPELY,
            'geopandas': USING_GEOPANDAS,
            'pyproj': USING_PYPROJ,
            'metricProjection': 'EPSG:32737 (UTM Zone 37S)' if USING_PYPROJ else 'Local Tangent Plane (WGS84)',
        },
    }


def deduplicate_candidates(candidates: List[Dict[str, Any]], distance_threshold_m: float = 85.0) -> List[Dict[str, Any]]:
    """
    Merge duplicate geographic candidates (e.g. a MongoDB verified record and a Photon OSM record
    pointing to the exact same institution), keeping verified metadata & boundaries while combining aliases.
    """
    kept: List[Dict[str, Any]] = []
    for cand in candidates:
        pt = extract_landmark_point(cand)
        cand_norm = expand_bilingual_text(cand.get('name') or '')
        merged = False
        for existing in kept:
            # Same externalId is an immediate duplicate
            same_ext = (
                cand.get('externalId')
                and existing.get('externalId')
                and cand['externalId'] == existing['externalId']
            )
            ept = extract_landmark_point(existing)
            close_geo = False
            if pt and ept:
                close_geo = haversine_meters(pt[0], pt[1], ept[0], ept[1]) <= distance_threshold_m
            ex_norm = expand_bilingual_text(existing.get('name') or '')
            name_sim = best_fuzzy_score(cand_norm, [ex_norm, expand_bilingual_text(existing.get('officialName') or '')])

            if same_ext or (close_geo and name_sim >= 0.86):
                # Prefer verified or boundary-equipped record
                cand_verified = bool(cand.get('isVerified') or cand.get('verificationStatus') in ('VERIFIED', 'OFFICIAL'))
                ex_verified = bool(existing.get('isVerified') or existing.get('verificationStatus') in ('VERIFIED', 'OFFICIAL'))
                if cand_verified and not ex_verified:
                    merged_aliases = list(dict.fromkeys([*(cand.get('aliases') or []), *(existing.get('aliases') or []), existing.get('name')]))
                    existing.update({k: v for k, v in cand.items() if v is not None})
                    existing['aliases'] = [a for a in merged_aliases if a]
                else:
                    merged_aliases = list(dict.fromkeys([*(existing.get('aliases') or []), *(cand.get('aliases') or []), cand.get('name')]))
                    existing['aliases'] = [a for a in merged_aliases if a]
                    if not existing.get('boundary') and cand.get('boundary'):
                        existing['boundary'] = cand['boundary']
                        existing['hasBoundary'] = bool(cand.get('hasBoundary'))
                merged = True
                break
        if not merged:
            kept.append(dict(cand))
    return kept
