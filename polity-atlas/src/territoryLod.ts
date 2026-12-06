export const territoryLevels = ['10km', '2km', '0.5km', 'original'] as const;
export type TerritoryLevel = typeof territoryLevels[number];
export const territoryTolerance: Record<TerritoryLevel, number> = { '10km': 10000, '2km': 2000, '0.5km': 500, original: 0 };
export const TERRITORY_ALGORITHM = 'territory-references-v2';
export function selectTerritoryLevel(scale: number, previous: TerritoryLevel): TerritoryLevel {
  let i = territoryLevels.indexOf(previous);
  while (i < 3 && scale * territoryTolerance[territoryLevels[i]] > 2) i++;
  while (i > 0 && scale * territoryTolerance[territoryLevels[i - 1]] <= 1.5) i--;
  return territoryLevels[i];
}
