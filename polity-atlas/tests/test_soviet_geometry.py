"""Validate the published v2 rings, including their final coastal round trip."""
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from geometry_io import read_geometry
from shapely.geometry import shape
from shapely.validation import explain_validity


class SovietGeometry(unittest.TestCase):
    def test_published_polygons_are_valid(self):
        dataset = ROOT / 'public/data/union-of-soviet-socialist-republics.json'
        records = json.loads(dataset.read_text(encoding='utf8'))['polities'][0]['territories']
        for ref in sorted({t['geometry'] for t in records}):
            with self.subTest(geometry=ref):
                g = shape(read_geometry(ref, dataset))
                self.assertFalse(g.is_empty)
                self.assertTrue(g.is_valid, explain_validity(g))


if __name__ == '__main__':
    unittest.main()
