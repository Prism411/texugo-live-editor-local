const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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

export async function fetchFileTree(): Promise<FileNode[]> {
  const res = await fetch(`${API_URL}/api/files/tree`);
  if (!res.ok) throw new Error("Failed to fetch file tree");
  return res.json();
}

export async function readFile(
  path: string
): Promise<{ path: string; content: string }> {
  const res = await fetch(`${API_URL}/api/files/read/${path}`);
  if (!res.ok) throw new Error(`Failed to read file: ${path}`);
  return res.json();
}

export async function saveFile(path: string, content: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/files/write/${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content }),
  });
  if (!res.ok) throw new Error(`Failed to save file: ${path}`);
}

export async function compileFile(
  filePath: string
): Promise<CompileResult> {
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
  return `${API_URL}/api/compile/pdf/${pdfPath}`;
}
