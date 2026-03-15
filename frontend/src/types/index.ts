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
