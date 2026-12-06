"""Resolve a territory geometry relative to its owning dataset file."""
import json
from pathlib import Path


def read_geometry(value, dataset_path):
    if not isinstance(value, str):
        return value
    source = (Path(dataset_path).parent / value).resolve()
    data = json.loads(source.read_text(encoding='utf8'))
    if data['type'] == 'FeatureCollection':
        if len(data['features']) != 1:
            raise ValueError(f'Expected one territory feature: {source}')
        return data['features'][0]['geometry']
    return data['geometry'] if data['type'] == 'Feature' else data
