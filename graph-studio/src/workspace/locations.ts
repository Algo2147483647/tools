export interface RecentLocation {
  exampleId?: string;
  id: string;
  kind: "file" | "workspace";
  name: string;
  location: string;
  openedAt: number;
  canReopen: boolean;
  lastGraph?: string;
}
export type LocationInput = Omit<RecentLocation, "id" | "openedAt" | "canReopen"> & { id?: string };
