import { useRef, useState } from "react";
import Icon from "../components/ui/Icon";
import type { WorkspaceControls } from "../app/workspace/workspaceControls";
import { openProjectTab, type ProjectLaunch } from "../app/workspace/projectLaunch";
import ExampleGallery from "./ExampleGallery";
import RecentProjects from "./RecentProjects";
import "./welcome.css";

export default function WelcomeScreen({ files, hasDocument }: { files: WorkspaceControls; hasDocument: boolean }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const createButton = useRef<HTMLButtonElement>(null);
  function launchProject(launch: ProjectLaunch) {
    const opened = openProjectTab(launch);
    files.setNotice(opened ? "" : "Allow pop-ups for Graph Studio to open a project in a new tab.");
    return opened;
  }
  function cancelCreate() {
    setCreating(false);
    files.setNotice("");
    createButton.current?.focus();
  }
  return (
    <main className="welcome-screen">
      <div className="welcome-inner">
        <section className="welcome-actions" aria-label="Workspace actions">
          <h1 className="welcome-title">Graph Studio</h1>
          <button
            ref={createButton}
            className="welcome-action primary"
            disabled={files.busy}
            aria-expanded={creating}
            aria-controls="welcome-create-workspace"
            onClick={() => setCreating((value) => !value)}
          >
            <Icon name="plus" size={25} />
            <span>
              <strong>Create workspace</strong>
            </span>
          </button>
          {creating && (
            <form
              id="welcome-create-workspace"
              className="welcome-create-workspace"
              aria-label="Create workspace"
              onSubmit={(event) => {
                event.preventDefault();
                if (!files.busy && name.trim() && launchProject({ type: "new-workspace", name })) setCreating(false);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && !files.busy) {
                  event.preventDefault();
                  cancelCreate();
                }
              }}
            >
              <label htmlFor="workspace-name">Workspace name</label>
              <input
                id="workspace-name"
                className="inline-input"
                autoFocus
                required
                maxLength={255}
                placeholder="My workspace"
                aria-describedby="workspace-create-help"
                value={name}
                disabled={files.busy}
                onChange={(event) => setName(event.target.value)}
              />
              <p id="workspace-create-help">Choose a location to create a new folder with this name.</p>
              <div className="welcome-create-actions">
                <button className="studio-button primary" type="submit" disabled={files.busy || !name.trim()}>
                  Choose location & create
                </button>
                <button className="studio-button" type="button" disabled={files.busy} onClick={cancelCreate}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          <button
            className="welcome-action"
            disabled={files.busy}
            onClick={() => launchProject({ type: "open-workspace" })}
          >
            <Icon name="folder" size={25} />
            <span>
              <strong>Open workspace</strong>
            </span>
          </button>
          <div className="welcome-graph-actions" role="group" aria-label="Individual graphs">
            <button
              className="welcome-action"
              onClick={() => launchProject({ type: "new-graph" })}
              disabled={files.busy}
            >
              <Icon name="plus" size={18} />
              <span>Create graph</span>
            </button>
            <button
              className="welcome-action"
              disabled={files.busy}
              onClick={() => launchProject({ type: "open-graph" })}
              aria-label="Open graph file"
            >
              <Icon name="file" size={18} />
              <span>Open graph</span>
            </button>
          </div>
          {(hasDocument || files.workspace) && (
            <div className="welcome-quick">
              <button onClick={() => files.setHomeVisible(false)}>Return to current session →</button>
            </div>
          )}
        </section>
        <RecentProjects files={files} onOpen={(item) => launchProject({ type: "recent", item })} />
        <ExampleGallery onOpen={(id) => launchProject({ type: "example", id })} busy={files.busy} />
      </div>
    </main>
  );
}
