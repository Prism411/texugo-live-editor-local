/**
 * Cliente HTTP para a API do Texugo Live Editor.
 *
 * Fonte única de verdade para todas as chamadas ao backend.
 * Cada função mapeia 1:1 para um endpoint da API — nenhum componente
 * ou hook deve fazer fetch() direto para o backend.
 */
import { API_URL } from "./config";
import type { FileNode, CompileResult, WorkspaceInfo, BrowseResult, RecentProject, Template, TexugoUser, Annotation, Preferences, GitStatus, GitCommit } from "@/types";

/** Cria erro com contexto HTTP para facilitar debug no console. */
function apiError(action: string, res: Response): Error {
  return new Error(`${action}: ${res.status} ${res.statusText}`);
}

// --- files ---

export async function fetchFileTree(): Promise<FileNode[]> {
  const res = await fetch(`${API_URL}/api/files/tree`);
  if (!res.ok) throw apiError("fetchFileTree", res);
  return res.json();
}

export async function readFile(path: string): Promise<{ path: string; content: string; version: number }> {
  const res = await fetch(`${API_URL}/api/files/read/${path}`);
  if (!res.ok) throw apiError(`readFile(${path})`, res);
  return res.json();
}

export class VersionConflictError extends Error {
  currentVersion: number;
  constructor(currentVersion: number) {
    super("Version conflict — file was modified externally");
    this.name = "VersionConflictError";
    this.currentVersion = currentVersion;
  }
}

export async function saveFile(path: string, content: string, baseVersion?: number): Promise<{ version: number }> {
  const body: Record<string, unknown> = { content };
  if (baseVersion !== undefined) {
    body.base_version = baseVersion;
  }
  const res = await fetch(`${API_URL}/api/files/write/${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status === 409) {
    const detail = await res.json().catch(() => ({ detail: { current_version: 0 } }));
    throw new VersionConflictError(detail.detail?.current_version ?? 0);
  }
  if (!res.ok) throw apiError(`saveFile(${path})`, res);
  return res.json();
}

// --- compile ---

export async function compileFile(filePath: string): Promise<CompileResult> {
  const res = await fetch(`${API_URL}/api/compile/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ file_path: filePath }),
  });
  if (!res.ok) {
    const detail = await res.json();
    return detail.detail || { success: false, errors: "Compilation failed" };
  }
  return res.json();
}

export function getPdfUrl(pdfPath: string): string {
  return `${API_URL}/api/compile/pdf/${pdfPath}?t=${Date.now()}`;
}

// --- workspace ---

export async function fetchWorkspace(): Promise<WorkspaceInfo> {
  const res = await fetch(`${API_URL}/api/workspace`);
  if (!res.ok) throw apiError("fetchWorkspace", res);
  return res.json();
}

export async function setWorkspace(path: string): Promise<WorkspaceInfo> {
  const res = await fetch(`${API_URL}/api/workspace`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) throw apiError(`setWorkspace(${path})`, res);
  return res.json();
}

export async function browseDirectories(path?: string): Promise<BrowseResult> {
  const url = path
    ? `${API_URL}/api/workspace/browse?path=${encodeURIComponent(path)}`
    : `${API_URL}/api/workspace/browse`;
  const res = await fetch(url);
  if (!res.ok) throw apiError("browseDirectories", res);
  return res.json();
}

export async function fetchRecentProjects(): Promise<RecentProject[]> {
  const res = await fetch(`${API_URL}/api/workspace/recent`);
  if (!res.ok) throw apiError("fetchRecentProjects", res);
  return res.json();
}

export async function createDirectory(path: string, name: string): Promise<{ path: string; name: string }> {
  const res = await fetch(`${API_URL}/api/workspace/mkdir`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, name }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => null);
    throw new Error(detail?.detail || `createDirectory: ${res.status}`);
  }
  return res.json();
}

export async function removeDirectory(path: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/workspace/rmdir`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) throw apiError("removeDirectory", res);
}

export async function removeRecentProject(path: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/workspace/recent`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  if (!res.ok) throw apiError("removeRecentProject", res);
}

// --- templates ---

export async function fetchTemplates(): Promise<Template[]> {
  const res = await fetch(`${API_URL}/api/templates`);
  if (!res.ok) throw apiError("fetchTemplates", res);
  return res.json();
}

export async function fetchTemplate(id: string): Promise<{ id: string; name: string; content: string }> {
  const res = await fetch(`${API_URL}/api/templates/${id}`);
  if (!res.ok) throw apiError(`fetchTemplate(${id})`, res);
  return res.json();
}

export async function deployTemplate(id: string): Promise<{ deployed: boolean; files: string[] }> {
  const res = await fetch(`${API_URL}/api/templates/${id}/deploy`, { method: "POST" });
  if (!res.ok) throw apiError(`deployTemplate(${id})`, res);
  return res.json();
}

// --- annotations ---

export async function identifyUser(name?: string): Promise<TexugoUser> {
  const res = await fetch(`${API_URL}/api/annotations/user`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw apiError("identifyUser", res);
  return res.json();
}

export async function fetchAnnotations(file?: string): Promise<Annotation[]> {
  const url = file
    ? `${API_URL}/api/annotations/?file=${encodeURIComponent(file)}`
    : `${API_URL}/api/annotations/`;
  const res = await fetch(url);
  if (!res.ok) throw apiError("fetchAnnotations", res);
  return res.json();
}

export async function createAnnotation(
  file: string,
  text: string,
  userId: string,
  opts?: { line?: number; lineEnd?: number; charFrom?: number; charTo?: number; selectedText?: string },
): Promise<Annotation> {
  const res = await fetch(`${API_URL}/api/annotations/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      file, text, user_id: userId,
      line: opts?.line, line_end: opts?.lineEnd,
      char_from: opts?.charFrom, char_to: opts?.charTo,
      selected_text: opts?.selectedText,
    }),
  });
  if (!res.ok) throw apiError("createAnnotation", res);
  return res.json();
}

export async function replyAnnotation(parentId: string, text: string, userId: string): Promise<Annotation> {
  const res = await fetch(`${API_URL}/api/annotations/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ parent_id: parentId, text, user_id: userId }),
  });
  if (!res.ok) throw apiError("replyAnnotation", res);
  return res.json();
}

export async function resolveAnnotation(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/annotations/resolve`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  if (!res.ok) throw apiError("resolveAnnotation", res);
}

export async function deleteAnnotation(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/annotations/${id}`, { method: "DELETE" });
  if (!res.ok) throw apiError("deleteAnnotation", res);
}

export async function updateAnnotationPositions(
  updates: Array<{ id: string; char_from: number; char_to: number }>,
): Promise<{ updated: number }> {
  const res = await fetch(`${API_URL}/api/annotations/positions`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ updates }),
  });
  if (!res.ok) throw apiError("updateAnnotationPositions", res);
  return res.json();
}

// --- preferences ---

export async function fetchPreferences(): Promise<Preferences> {
  const res = await fetch(`${API_URL}/api/preferences`);
  if (!res.ok) throw apiError("fetchPreferences", res);
  return res.json();
}

export async function fetchPreferenceDefaults(): Promise<Preferences> {
  const res = await fetch(`${API_URL}/api/preferences/defaults`);
  if (!res.ok) throw apiError("fetchPreferenceDefaults", res);
  return res.json();
}

export async function updatePreferences(prefs: Partial<Preferences>): Promise<Preferences> {
  const res = await fetch(`${API_URL}/api/preferences`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferences: prefs }),
  });
  if (!res.ok) throw apiError("updatePreferences", res);
  return res.json();
}

// --- collab sharing ---

export async function createShareToken(workspace: string, file: string | null): Promise<{ token: string }> {
  const res = await fetch(`${API_URL}/api/collab/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspace, file }),
  });
  if (!res.ok) throw apiError("createShareToken", res);
  return res.json();
}

export async function joinShareToken(token: string): Promise<{ workspace: string; file: string | null }> {
  const res = await fetch(`${API_URL}/api/collab/join/${token}`);
  if (!res.ok) throw apiError("joinShareToken", res);
  return res.json();
}

// --- git ---

async function gitPost(endpoint: string, body?: object): Promise<{ success: boolean; stdout: string; stderr: string }> {
  const res = await fetch(`${API_URL}/api/git${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    return { success: false, stdout: "", stderr: `HTTP ${res.status} ${res.statusText}` };
  }
  return res.json();
}

export async function gitStatus(): Promise<GitStatus> {
  const res = await fetch(`${API_URL}/api/git/status`);
  return res.json();
}

export async function gitInit() { return gitPost("/init"); }
export async function gitCommit(message: string, files?: string[]) { return gitPost("/commit", { message, files }); }
export async function gitPush(remote = "origin", branch = "") { return gitPost("/push", { remote, branch }); }
export async function gitPull(remote = "origin", branch = "") { return gitPost("/pull", { remote, branch }); }

export async function gitLog(count = 20): Promise<{ commits: GitCommit[] }> {
  const res = await fetch(`${API_URL}/api/git/log?count=${count}`);
  return res.json();
}

export async function gitBranches(): Promise<{ branches: string[]; current: string }> {
  const res = await fetch(`${API_URL}/api/git/branches`);
  return res.json();
}

export async function gitCheckout(name: string) { return gitPost("/checkout", { name }); }
export async function gitCreateBranch(name: string) { return gitPost("/branch", { name }); }
export async function gitStash(action = "push") { return gitPost("/stash", { action }); }
export async function gitRemoteAdd(name: string, url: string) { return gitPost("/remote-add", { name, url }); }

export async function gitRemotes(): Promise<{ remotes: { name: string; url: string }[] }> {
  const res = await fetch(`${API_URL}/api/git/remotes`);
  return res.json();
}
