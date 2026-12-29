"""
Offline Training & Evaluation Script for the MTAAFIX Place Ranker.

Reads verified feedback from MongoDB `locationSearchFeedback` (plus optionally
an explicit JSON dataset of verified positive/negative examples) and runs
held-out evaluation (Precision@1, Recall@3, Top Candidate Accuracy, False-Match Rate).
Only deploys a new Joblib model artifact if it outperforms the cold-start baseline.

Usage:
  geospatial\.venv\Scripts\python.exe geospatial\scripts\train_ranker.py
  geospatial\.venv\Scripts\python.exe geospatial\scripts\train_ranker.py --from-file path\to\pairs.json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

PROJECT_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_ROOT))

from geospatial.ml_ranker import train_and_evaluate  # noqa: E402


def load_examples_from_mongodb(mongo_uri: str, db_name: str) -> List[Dict[str, Any]]:
    try:
        from pymongo import MongoClient  # type: ignore
    except ImportError:
        print('[Train] pymongo is not installed in this venv; cannot read MongoDB directly.')
        return []

    client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
    col = client[db_name]['locationSearchFeedback']
    examples: List[Dict[str, Any]] = []
    for doc in col.find({}):
        query = doc.get('query')
        sel = doc.get('selectedCandidate')
        if not query or not sel:
            continue
        bias = (doc.get('searchContext') or {}).get('biasLocation')
        examples.append({
            'query': query,
            'candidate': sel,
            'label': 1,
            'deviceLocation': bias,
        })
        for rej in doc.get('rejectedCandidates') or []:
            examples.append({
                'query': query,
                'candidate': rej,
                'label': 0,
                'deviceLocation': bias,
            })
    return examples


def main() -> int:
    parser = argparse.ArgumentParser(description='Offline MTAAFIX Place Ranker Trainer')
    parser.add_argument('--from-file', type=Path, help='Optional JSON file with labeled examples')
    parser.add_argument('--mongo-uri', type=str, default=os.environ.get('MONGODB_URI', 'mongodb://127.0.0.1:27017/mtaafix'))
    parser.add_argument('--min-examples', type=int, default=20)
    args = parser.parse_args()

    examples: List[Dict[str, Any]] = []
    if args.from_file:
        examples = json.loads(args.from_file.read_text(encoding='utf-8'))
    else:
        db_name = args.mongo_uri.rstrip('/').split('/')[-1].split('?')[0] or 'mtaafix'
        examples = load_examples_from_mongodb(args.mongo_uri, db_name)

    report = train_and_evaluate(examples, min_examples=args.min_examples, save_artifact=True)
    print(json.dumps(report, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
