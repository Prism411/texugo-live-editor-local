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
  compileOnOpen: boolean;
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

export interface Template {
  id: string;
  name: string;
  description: string;
  file: string;
}

export interface TexugoUser {
  id: string;
  name: string;
  hostname: string;
  created: string;
}

export interface Annotation {
  id: string;
  file: string;
  line: number | null;
  text: string;
  author: { id: string; name: string };
  created: string;
  resolved: boolean;
}
