"""Contract checks for baseline-owned coastal outlines (no historical assertions)."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from territory_format import TerritoryConverter
from shapely.geometry import Polygon, Point, mapping


class CoastContract(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        b = Path(self.temp.name) / 'basemap'
        b.mkdir()
        self.land = Polygon([(50, 10), (60, 10), (60, 20), (50, 20)])
        raw = json.dumps({'type': 'FeatureCollection', 'features': [{
            'type': 'Feature', 'properties': {}, 'geometry': {
                'type': 'LineString', 'coordinates': list(self.land.exterior.coords)
            }}]}).encode()
        (b / 'coastline.geojson').write_bytes(raw)
        (b / 'coast-index.json').write_text(json.dumps({
            'schemaVersion': 1, 'version': hashlib.sha256(raw).hexdigest(),
            'file': 'coastline.geojson', 'lines': {'a': {
                'feature': 0, 'part': 0, 'closed': True, 'length': 5
            }}}), encoding='utf8')
        self.converter = TerritoryConverter(b)

    def tearDown(self):
        self.temp.cleanup()

    def test_old_coastal_offsets_do_not_constrain_the_result(self):
        outputs = []
        for east in (59.98, 60.02):
            doc, _, geometry = self.converter.convert(Polygon([(55, 10), (east, 10), (east, 20), (55, 20)]))
            self.assertAlmostEqual(geometry.area, 50, places=6)
            self.assertEqual(len(doc['polygons'][0]['outer']), 2)
            outputs.append(doc)
        self.assertEqual(outputs[0], outputs[1])

    def test_straight_inland_cut_is_not_dropped_near_the_coast(self):
        _, _, geometry = self.converter.convert(Polygon([(59.95, 10), (60, 10), (60, 20), (59.95, 20)]))
        self.assertAlmostEqual(geometry.area, .5, places=6)

    def test_full_island_has_one_reference_without_connectors(self):
        doc, _, geometry = self.converter.convert(self.land)
        parts = doc['polygons'][0]['outer']
        self.assertTrue(geometry.equals(self.land))
        self.assertEqual(len(parts), 1)
        self.assertTrue(parts[0]['whole'])

    def test_crossing_the_source_array_seam_does_not_split_a_coast(self):
        doc, _, geometry = self.converter.convert(Polygon([(50, 10), (55, 10), (55, 20), (50, 20)]))
        parts = doc['polygons'][0]['outer']
        self.assertAlmostEqual(geometry.area, 50, places=6)
        self.assertEqual(sum(p['type'] == 'coast' for p in parts), 1)
        self.assertEqual(len(parts), 2)
        self.assertTrue(next(p for p in parts if p['type'] == 'coast').get('wrap'))

    def test_landlocked_boundary_and_hole_are_preserved(self):
        source = Polygon([(52, 12), (58, 12), (58, 18), (52, 18)],
                         [[(54, 14), (55, 14), (55, 15), (54, 15)]])
        doc, _, geometry = self.converter.convert(source)
        self.assertTrue(geometry.equals(source))
        self.assertFalse(geometry.covers(Point(54.5, 14.5)))
        self.assertTrue(all(p['type'] == 'boundary' for p in doc['polygons'][0]['outer']))


if __name__ == '__main__':
    unittest.main()
