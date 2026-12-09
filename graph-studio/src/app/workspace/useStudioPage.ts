import { useEffect, useState } from "react";
import { projectPath } from "./projectLaunch";

const homePath = `${import.meta.env.BASE_URL}home/`;

function isHomeVisible() {
  const { pathname } = window.location;
  return pathname !== projectPath && pathname !== projectPath.slice(0, -1) && pathname !== `${projectPath}index.html`;
}

export function useStudioPage() {
  const [homeVisible, updateHomeVisible] = useState(isHomeVisible);

  useEffect(() => {
    const syncPage = () => updateHomeVisible(isHomeVisible());
    window.addEventListener("popstate", syncPage);
    return () => window.removeEventListener("popstate", syncPage);
  }, []);

  function setHomeVisible(visible: boolean) {
    // Keep the live workspace and any unsaved graph when switching pages.
    if (visible !== isHomeVisible()) window.history.pushState(null, "", visible ? homePath : projectPath);
    updateHomeVisible(visible);
  }

  return { homeVisible, setHomeVisible };
}
