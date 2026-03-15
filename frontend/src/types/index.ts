export interface FileNode {
  name: string;
  path: string;
  type: "file" | "directory";
  children?: FileNode[];
}

export interface CompileResult {
  success: boolean;
  pdf_path: string | null;
  output: string;
  errors: string;
  return_code: number;
}

export type EditorStatus = "idle" | "saved" | "compiled" | "error";

export type CompileMode = "manual" | "on-save" | "auto";

export interface Settings {
  compileMode: CompileMode;
  autoCompileDelay: number;
  fontSize: number;
}

export interface WorkspaceInfo {
  path: string;
  name: string;
}

export interface DirectoryEntry {
  name: string;
  path: string;
}

export interface BrowseResult {
  current: string;
  parent: string | null;
  directories: DirectoryEntry[];
}

export interface RecentProject {
  path: string;
  name: string;
  last_opened: string;
}
