import type { RecentLocation } from "./locations";

export interface RecentProject {
  location: RecentLocation;
  recordIds: string[];
}

export function recentProjects(locations: RecentLocation[]): RecentProject[] {
  return [...locations]
    .sort((a, b) => b.openedAt - a.openedAt)
    .map((location) => ({ location, recordIds: [location.id] }));
}
