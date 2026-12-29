"""
MTAAFIX Internal Python Geospatial & Machine Learning Microservice.

Runs strictly on localhost (127.0.0.1:8001) and is called internally by the
Node.js Express API. Uses FastAPI + Uvicorn when installed, with a stdlib
ThreadingHTTPServer fallback exposing the exact same endpoints and contracts.
"""

from __future__ import annotations

import json
import os
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from geospatial.fuzzy_matcher import USING_RAPIDFUZZ
from geospatial.ml_ranker import (
    USING_JOBLIB,
    USING_SKLEARN,
    PlaceRankerEngine,
    train_and_evaluate,
)
from geospatial.spatial_engine import (
    USING_GEOPANDAS,
    USING_PYPROJ,
    USING_SHAPELY,
    calculate_location_matches,
    distance_to_geometry_meters,
    point_in_geometry,
    validate_geometry,
)

STARTED_AT = time.time()
RANKER = PlaceRankerEngine()
INTERNAL_TOKEN = os.environ.get('GEO_ML_SERVICE_TOKEN', '').strip()


def _authorized(token_header: Optional[str]) -> bool:
    if not INTERNAL_TOKEN:
        return True
    return token_header == INTERNAL_TOKEN


def handle_health() -> Dict[str, Any]:
    return {
        'status': 'UP',
        'service': 'mtaafix-geospatial-ml',
        'host': os.environ.get('GEO_ML_HOST', '127.0.0.1'),
        'port': int(os.environ.get('GEO_ML_PORT', '8001')),
        'uptimeSeconds': int(time.time() - STARTED_AT),
        'modelMode': RANKER.mode,
        'modelVersion': RANKER.model_version,
        'modelEvaluation': RANKER.model_metrics,
        'capabilities': {
            'sklearn': USING_SKLEARN,
            'rapidfuzz': USING_RAPIDFUZZ,
            'shapely': USING_SHAPELY,
            'geopandas': USING_GEOPANDAS,
            'pyproj': USING_PYPROJ,
            'joblib': USING_JOBLIB,
            'purePythonFallbacksActive': not (USING_SKLEARN and USING_RAPIDFUZZ and USING_SHAPELY),
        },
    }


def handle_rank_candidates(payload: Dict[str, Any]) -> Dict[str, Any]:
    query = str(payload.get('query') or '').strip()
    candidates = payload.get('candidates') or []
    device_location = payload.get('deviceLocation')
    admin_context = payload.get('adminContext')
    deduplicate = bool(payload.get('deduplicate', True))
    return RANKER.rank_candidates(
        query=query,
        candidates=candidates,
        device_location=device_location,
        admin_context=admin_context,
        deduplicate=deduplicate,
    )


def handle_validate_boundary(payload: Dict[str, Any]) -> Dict[str, Any]:
    landmark = payload.get('landmark') or payload
    boundary = landmark.get('boundary')
    validation = validate_geometry(boundary)
    lat = payload.get('latitude')
    lon = payload.get('longitude')
    is_inside = False
    dist_m: Optional[float] = None
    if validation['isValid'] and lat is not None and lon is not None:
        is_inside = point_in_geometry(float(lat), float(lon), boundary)
        dist_m = 0.0 if is_inside else distance_to_geometry_meters(float(lat), float(lon), boundary)
    return {
        **validation,
        'isInside': is_inside,
        'distanceToBoundaryMeters': dist_m,
    }


def handle_calculate_location_matches(payload: Dict[str, Any]) -> Dict[str, Any]:
    lat = float(payload['latitude'])
    lon = float(payload['longitude'])
    landmarks = payload.get('landmarks') or []
    radius = float(payload.get('proximityRadiusMeters') or 1500.0)
    return calculate_location_matches(lat, lon, landmarks, proximity_radius_meters=radius)


def handle_train_ranker(payload: Dict[str, Any]) -> Dict[str, Any]:
    examples = payload.get('examples') or []
    min_examples = int(payload.get('minExamples') or 20)
    save_artifact = bool(payload.get('saveArtifact', True))
    result = train_and_evaluate(examples, min_examples=min_examples, save_artifact=save_artifact)
    if result.get('deployed'):
        RANKER.load_latest_model()
    return result


# ---- FastAPI app (used when fastapi + uvicorn are installed) ----
try:
    from fastapi import FastAPI, Header, HTTPException, Request  # type: ignore

    app = FastAPI(title='MTAAFIX Geospatial & ML Engine', docs_url=None, redoc_url=None)

    @app.get('/health')
    def _health():
        return handle_health()

    @app.post('/rank-place-candidates')
    async def _rank(request: Request, x_internal_token: Optional[str] = Header(default=None)):
        if not _authorized(x_internal_token):
            raise HTTPException(status_code=403, detail='Forbidden')
        return handle_rank_candidates(await request.json())

    @app.post('/validate-landmark-boundary')
    async def _validate_boundary(request: Request, x_internal_token: Optional[str] = Header(default=None)):
        if not _authorized(x_internal_token):
            raise HTTPException(status_code=403, detail='Forbidden')
        return handle_validate_boundary(await request.json())

    @app.post('/calculate-location-matches')
    async def _calc_matches(request: Request, x_internal_token: Optional[str] = Header(default=None)):
        if not _authorized(x_internal_token):
            raise HTTPException(status_code=403, detail='Forbidden')
        return handle_calculate_location_matches(await request.json())

    @app.post('/train-place-ranker')
    async def _train(request: Request, x_internal_token: Optional[str] = Header(default=None)):
        if not _authorized(x_internal_token):
            raise HTTPException(status_code=403, detail='Forbidden')
        return handle_train_ranker(await request.json())

    HAS_FASTAPI = True
except ImportError:
    app = None
    HAS_FASTAPI = False


class _StdlibHandler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send_json(self, status: int, body: Dict[str, Any]) -> None:
        raw = json.dumps(body, default=str).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:
        if self.path.split('?')[0] == '/health':
            self._send_json(200, handle_health())
        else:
            self._send_json(404, {'detail': 'Not Found'})

    def do_POST(self) -> None:
        if not _authorized(self.headers.get('X-Internal-Token')):
            self._send_json(403, {'detail': 'Forbidden'})
            return
        length = int(self.headers.get('Content-Length') or '0')
        raw = self.rfile.read(length) if length > 0 else b'{}'
        try:
            payload = json.loads(raw.decode('utf-8'))
        except json.JSONDecodeError:
            self._send_json(400, {'detail': 'Invalid JSON payload'})
            return

        path = self.path.split('?')[0]
        try:
            if path == '/rank-place-candidates':
                self._send_json(200, handle_rank_candidates(payload))
            elif path == '/validate-landmark-boundary':
                self._send_json(200, handle_validate_boundary(payload))
            elif path == '/calculate-location-matches':
                self._send_json(200, handle_calculate_location_matches(payload))
            elif path == '/train-place-ranker':
                self._send_json(200, handle_train_ranker(payload))
            else:
                self._send_json(404, {'detail': 'Not Found'})
        except KeyError as exc:
            self._send_json(400, {'detail': f'Missing required field: {exc}'})
        except Exception as exc:
            self._send_json(500, {'detail': str(exc)})


def serve(host: str = '127.0.0.1', port: int = 8001) -> None:
    if HAS_FASTAPI:
        try:
            import uvicorn  # type: ignore

            print(f'[MTAAFIX Geo-ML] Starting FastAPI/Uvicorn server on http://{host}:{port}')
            uvicorn.run(app, host=host, port=port, log_level='info')
            return
        except ImportError:
            pass

    server = ThreadingHTTPServer((host, port), _StdlibHandler)
    print(f'[MTAAFIX Geo-ML] Starting HTTP Geospatial/ML server on http://{host}:{port} (mode={RANKER.mode})')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.shutdown()


if __name__ == '__main__':
    h = os.environ.get('GEO_ML_HOST', '127.0.0.1')
    p = int(os.environ.get('GEO_ML_PORT', '8001'))
    serve(host=h, port=p)
