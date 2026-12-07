import type { MapLod } from './mapLod';
import type { TerritoryAsset } from './domain';
import type { PackedGeometry } from './geometryCodec';
export type TerritoryRequest = { type: 'prepare'; id: number; url: string; level: MapLod } | { type: 'cancel'; id: number };
export type TerritoryResponse = { id: number; asset: TerritoryAsset; level: MapLod; packed: PackedGeometry; computeMs: number } | { id: number; error: string };
