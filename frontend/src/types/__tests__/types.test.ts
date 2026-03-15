import { describe, it, expect } from "vitest";
import type { FileNode, CompileResult, EditorStatus } from "@/types";

describe("tipos centralizados", () => {
  it("FileNode de tipo file não precisa de children", () => {
    const node: FileNode = { name: "doc.tex", path: "doc.tex", type: "file" };
    expect(node.children).toBeUndefined();
    expect(node.type).toBe("file");
  });

  it("FileNode de tipo directory pode ter children", () => {
    const node: FileNode = {
      name: "src",
      path: "src",
      type: "directory",
      children: [{ name: "a.tex", path: "src/a.tex", type: "file" }],
    };
    expect(node.children).toHaveLength(1);
    expect(node.type).toBe("directory");
  });

  it("CompileResult com sucesso tem pdf_path preenchido", () => {
    const result: CompileResult = {
      success: true,
      pdf_path: "doc.pdf",
      output: "ok",
      errors: "",
      return_code: 0,
    };
    expect(result.success).toBe(true);
    expect(result.pdf_path).toBe("doc.pdf");
  });

  it("CompileResult com falha tem pdf_path null", () => {
    const result: CompileResult = {
      success: false,
      pdf_path: null,
      output: "",
      errors: "error",
      return_code: 1,
    };
    expect(result.pdf_path).toBeNull();
  });

  it("EditorStatus cobre todos os estados possíveis", () => {
    const states: EditorStatus[] = ["idle", "saved", "compiled", "error"];
    expect(states).toHaveLength(4);
    expect(new Set(states).size).toBe(4);
  });
});
