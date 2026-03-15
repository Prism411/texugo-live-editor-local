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

export interface SyntaxColors {
  command: string;
  bold: string;
  italic: string;
  heading: string;
  comment: string;
  math: string;
  bracket: string;
  environment: string;
  string: string;
  number: string;
}

export interface EditorTheme {
  background: string;
  foreground: string;
  accent: string;
  sidebar: string;
  border: string;
}

export interface Preferences {
  defaultWorkspace: string;
  userName: string;
  syntaxColors: SyntaxColors;
  editorTheme: EditorTheme;
  compileMode: CompileMode;
  compileOnOpen: boolean;
  autoCompileDelay: number;
  fontSize: number;
}

export interface Settings {
  compileMode: CompileMode;
  autoCompileDelay: number;
  fontSize: number;
  compileOnOpen: boolean;
  annotationColor: string;
  showAnnotationOnHover: boolean;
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

export interface GitStatus {
  is_repo: boolean;
  repo_root?: string;
  is_subdir?: boolean;
  branch?: string;
  changed_files?: { status: string; file: string }[];
  recent_commits?: string[];
  has_remote?: boolean;
}

export interface GitCommit {
  hash: string;
  message: string;
}

export interface Annotation {
  id: string;
  file: string;
  line: number | null;
  line_end: number | null;
  char_from: number | null;
  char_to: number | null;
  text: string;
  selected_text: string | null;
  parent_id: string | null;
  author: { id: string; name: string };
  created: string;
  resolved: boolean;
}
