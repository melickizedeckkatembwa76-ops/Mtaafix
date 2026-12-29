import json
import threading
import unittest
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

from geospatial.ml_ranker import PlaceRankerEngine, train_and_evaluate
from geospatial.server import _StdlibHandler
from geospatial.spatial_engine import (
    calculate_location_matches,
    distance_to_geometry_meters,
    haversine_meters,
    point_in_geometry,
    validate_geometry,
)
from geospatial.text_normalizer import expand_bilingual_text, generate_acronym, normalize_text

DATA_PATH = Path(__file__).resolve().parents[1] / 'data' / 'tanzania_osm_landmarks.json'


class GeospatialMLEngineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = json.loads(DATA_PATH.read_text(encoding='utf-8'))
        cls.landmarks = raw['records']
        cls.ranker = PlaceRankerEngine()

    def test_text_normalization_swahili_english_and_acronyms(self):
        self.assertEqual(normalize_text('  National Institute of Transport!! '), 'national institute of transport')
        self.assertEqual(
            expand_bilingual_text('Chuo cha Taifa cha Usafirishaji'),
            'national institute of transport',
        )
        self.assertEqual(generate_acronym('National Institute of Transport'), 'nit')
        self.assertEqual(generate_acronym('Muhimbili National Hospital'), 'mnh')
        self.assertEqual(generate_acronym('Sokoine University of Agriculture'), 'sua')
        self.assertEqual(expand_bilingual_text('Loyola High School Dar es Salaam'), 'loyola high school dar es salaam')

    def test_nit_alias_and_typo_ranking(self):
        # NIT abbreviation should match National Institute of Transport at top
        res_nit = self.ranker.rank_candidates('NIT', self.landmarks)
        self.assertTrue(len(res_nit['candidates']) > 0)
        self.assertEqual(res_nit['candidates'][0]['externalId'], 'way/363910319')

        # Missing word "National Institute Transport" should match NIT
        res_typo = self.ranker.rank_candidates('National Institute Transport', self.landmarks)
        self.assertEqual(res_typo['candidates'][0]['externalId'], 'way/363910319')

        # Loyola typo / partial
        res_loyola = self.ranker.rank_candidates('Loyola High Sch', self.landmarks)
        self.assertEqual(res_loyola['candidates'][0]['externalId'], 'way/363008694')

    def test_mabibo_ambiguity_detection(self):
        # Multiple candidates exist in Mabibo (Mabibo Ward, NIT Mabibo, Loyola High School, Mabibo Health Centre)
        res = self.ranker.rank_candidates('Mabibo', self.landmarks)
        self.assertTrue(len(res['candidates']) >= 2)
        self.assertEqual(res['candidates'][0]['name'], 'Mabibo')
        # Add a synthetic Mabibo street/market >300m away with close score to verify ambiguity guard
        mabibo_candidates = [
            {
                'name': 'Mabibo',
                'officialName': 'Mabibo Ward',
                'category': 'WARD',
                'region': 'Dar es Salaam',
                'district': 'Ubungo',
                'ward': 'Mabibo',
                'location': {'type': 'Point', 'coordinates': [39.2273417, -6.8083520]},
                'source': 'OPENSTREETMAP',
                'isVerified': True,
            },
            {
                'name': 'Mabibo',
                'officialName': 'Mabibo Market',
                'category': 'NEIGHBORHOOD',
                'region': 'Dar es Salaam',
                'district': 'Kinondoni',
                'ward': 'Mabibo',
                'location': {'type': 'Point', 'coordinates': [39.2350, -6.8150]},
                'source': 'PHOTON_OSM',
                'isVerified': False,
            },
        ]
        amb = self.ranker.rank_candidates('Mabibo', mabibo_candidates)
        self.assertTrue(amb['isAmbiguous'])
        self.assertFalse(amb['autoSelectAllowed'])

    def test_ranker_never_fabricates_coordinates(self):
        res = self.ranker.rank_candidates('National Institute of Transport', self.landmarks)
        top = res['candidates'][0]
        self.assertAlmostEqual(top['latitude'], -6.8029725, places=6)
        self.assertAlmostEqual(top['longitude'], 39.2218501, places=6)

    def test_polygon_and_multipolygon_validation_and_inside_vs_near(self):
        # Inside real NIT boundary (-6.8029725, 39.2218501)
        inside_nit = calculate_location_matches(-6.8029725, 39.2218501, self.landmarks)
        self.assertTrue(inside_nit['insidePolygon'])
        self.assertEqual(inside_nit['nearestLandmark']['locationStatus'], 'INSIDE')
        self.assertEqual(inside_nit['nearestLandmark']['displayLabel'], 'INSIDE NATIONAL INSTITUTE OF TRANSPORT')
        self.assertEqual(inside_nit['inferredAdministrative']['ward'], 'Mabibo')
        self.assertEqual(inside_nit['inferredAdministrative']['district'], 'Ubungo')
        self.assertEqual(inside_nit['inferredAdministrative']['region'], 'Dar es Salaam')

        # Just outside NIT boundary (~250m north of NIT boundary at -6.7985, 39.22185) -> must be NEAR, NOT INSIDE
        near_nit = calculate_location_matches(-6.7985, 39.22185, self.landmarks)
        self.assertFalse(near_nit['insidePolygon'])
        self.assertEqual(near_nit['nearestLandmark']['locationStatus'], 'NEAR')
        self.assertEqual(near_nit['nearestLandmark']['displayLabel'], 'NEAR NATIONAL INSTITUTE OF TRANSPORT')
        self.assertGreater(near_nit['nearestLandmark']['distanceMeters'], 100)

        # Inside Loyola High School (-6.8148511, 39.2317281)
        inside_loyola = calculate_location_matches(-6.8148511, 39.2317281, self.landmarks)
        self.assertTrue(inside_loyola['insidePolygon'])
        self.assertEqual(inside_loyola['nearestLandmark']['locationStatus'], 'INSIDE')
        self.assertIn('LOYOLA HIGH SCHOOL', inside_loyola['nearestLandmark']['displayLabel'])

        # Unverified polygon must NEVER grant INSIDE status
        unverified_poly = [
            {
                'name': 'Unverified Campus',
                'officialName': 'Unverified Campus',
                'category': 'SCHOOL',
                'isVerified': False,
                'verificationStatus': 'UNVERIFIED',
                'boundaryVerified': False,
                'location': {'type': 'Point', 'coordinates': [39.25, -6.82]},
                'boundary': {
                    'type': 'Polygon',
                    'coordinates': [[[39.248, -6.818], [39.252, -6.818], [39.252, -6.822], [39.248, -6.822], [39.248, -6.818]]],
                },
            }
        ]
        res_unv = calculate_location_matches(-6.82, 39.25, unverified_poly)
        self.assertFalse(res_unv['insidePolygon'])
        self.assertEqual(res_unv['nearestLandmark']['locationStatus'], 'NEAR')

        # MultiPolygon validation and point-in-polygon
        multi = {
            'type': 'MultiPolygon',
            'coordinates': [
                [[[39.20, -6.80], [39.21, -6.80], [39.21, -6.81], [39.20, -6.81], [39.20, -6.80]]],
                [[[39.22, -6.80], [39.23, -6.80], [39.23, -6.81], [39.22, -6.81], [39.22, -6.80]]],
            ],
        }
        self.assertTrue(validate_geometry(multi)['isValid'])
        self.assertTrue(point_in_geometry(-6.805, 39.225, multi))
        self.assertFalse(point_in_geometry(-6.805, 39.215, multi))
        self.assertGreater(distance_to_geometry_meters(-6.805, 39.215, multi), 400)

    def test_metric_distance_accuracy(self):
        # NIT (-6.8029725, 39.2218501) to Loyola (-6.8148511, 39.2317281) is ~1.71 km
        d = haversine_meters(-6.8029725, 39.2218501, -6.8148511, 39.2317281)
        self.assertTrue(1600 < d < 1850, f'Expected ~1710m, got {d}')

    def test_training_pipeline_cold_start_and_evaluation(self):
        # Insufficient data refuses to deploy
        insufficient = train_and_evaluate([], min_examples=20, save_artifact=False)
        self.assertEqual(insufficient['status'], 'INSUFFICIENT_DATA')
        self.assertFalse(insufficient['deployed'])

        # 24 balanced labeled examples across 6 queries
        queries = [
            ('NIT', 'way/363910319'),
            ('National Institute of Transport', 'way/363910319'),
            ('Loyola High School', 'way/363008694'),
            ('Mabibo', 'relation/5477216'),
            ('Muhimbili', 'way/muhimbili-mnh'),
            ('UDSM', 'way/udsm-mlimani'),
        ]
        examples = []
        for q, pos_id in queries:
            for lm in self.landmarks[:5]:
                examples.append({
                    'query': q,
                    'candidate': lm,
                    'label': 1 if lm['externalId'] == pos_id else 0,
                })
        report = train_and_evaluate(examples, min_examples=20, save_artifact=False)
        self.assertTrue(report['trained'])
        self.assertIn('precisionAt1', report['trainedEvaluation'])
        self.assertIn('recallAt3', report['trainedEvaluation'])
        self.assertIn('falseMatchRate', report['trainedEvaluation'])

    def test_http_server_endpoints(self):
        httpd = ThreadingHTTPServer(('127.0.0.1', 0), _StdlibHandler)
        port = httpd.server_address[1]
        th = threading.Thread(target=httpd.serve_forever, daemon=True)
        th.start()
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{port}/health', timeout=5) as r:
                health = json.loads(r.read().decode('utf-8'))
            self.assertEqual(health['status'], 'UP')

            req = urllib.request.Request(
                f'http://127.0.0.1:{port}/rank-place-candidates',
                data=json.dumps({'query': 'NIT', 'candidates': self.landmarks}).encode('utf-8'),
                headers={'Content-Type': 'application/json'},
            )
            with urllib.request.urlopen(req, timeout=5) as r:
                ranked = json.loads(r.read().decode('utf-8'))
            self.assertEqual(ranked['candidates'][0]['externalId'], 'way/363910319')

            req2 = urllib.request.Request(
                f'http://127.0.0.1:{port}/calculate-location-matches',
                data=json.dumps({'latitude': -6.8029725, 'longitude': 39.2218501, 'landmarks': self.landmarks}).encode('utf-8'),
                headers={'Content-Type': 'application/json'},
            )
            with urllib.request.urlopen(req2, timeout=5) as r:
                loc_match = json.loads(r.read().decode('utf-8'))
            self.assertTrue(loc_match['insidePolygon'])
            self.assertEqual(loc_match['nearestLandmark']['locationStatus'], 'INSIDE')
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == '__main__':
    unittest.main()
