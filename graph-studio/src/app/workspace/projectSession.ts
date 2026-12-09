export type ProjectSession =
  { kind: "workspace"; id: string; graph: string | null } | { kind: "file"; id: string; graph: string };

const sessionKey = "graph-studio:project-session";

export function readProjectSession(): ProjectSession | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null");
    if (typeof session?.id !== "string" || !session.id) return null;
    if (session.kind === "workspace" && (typeof session.graph === "string" || session.graph === null)) return session;
    if (session.kind === "file" && typeof session.graph === "string") return session;
  } catch {
    // Storage can be unavailable or contain an invalid record.
  }
  return null;
}

export function saveProjectSession(session: ProjectSession | null, storage = window.sessionStorage) {
  if (session) storage.setItem(sessionKey, JSON.stringify(session));
  else storage.removeItem(sessionKey);
}
