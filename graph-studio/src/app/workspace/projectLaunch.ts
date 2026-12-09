import type { RecentLocation } from "../../workspace/locations";
import { saveProjectSession } from "./projectSession";

export type ProjectLaunch =
  | { type: "new-graph" | "open-graph" | "open-workspace" }
  | { type: "new-workspace"; name: string }
  | { type: "example"; id: string }
  | { type: "recent"; item: RecentLocation };

export const projectPath = `${import.meta.env.BASE_URL}project/`;
const launchKey = "graph-studio:project-launch";

export function openProjectTab(launch: ProjectLaunch): boolean {
  const tab = window.open("about:blank", "_blank");
  if (!tab) return false;
  try {
    // Pass the action to the new tab without putting project details in the address.
    saveProjectSession(null, tab.sessionStorage);
    tab.sessionStorage.setItem(launchKey, JSON.stringify(launch));
    tab.opener = null;
    tab.location.replace(new URL(projectPath, window.location.href));
    return true;
  } catch {
    tab.close();
    return false;
  }
}

export function takeProjectLaunch(): ProjectLaunch | null {
  try {
    const launch = sessionStorage.getItem(launchKey);
    if (!launch) return null;
    sessionStorage.removeItem(launchKey);
    return JSON.parse(launch);
  } catch {
    return null;
  }
}
