import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchFileTree, readFile, saveFile, compileFile, getPdfUrl } from "../api";

const mockFetch = vi.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

describe("fetchFileTree", () => {
  it("retorna árvore de arquivos quando a api responde com sucesso", async () => {
    const tree = [{ name: "main.tex", path: "main.tex", type: "file" }];
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(tree) });

    const result = await fetchFileTree();
    expect(result).toEqual(tree);
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/files/tree"));
  });

  it("lança erro quando a api falha", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500 });
    await expect(fetchFileTree()).rejects.toThrow("Failed to fetch file tree");
  });
});

describe("readFile", () => {
  it("retorna path e content do arquivo lido", async () => {
    const response = { path: "doc.tex", content: "\\documentclass{article}" };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(response) });

    const result = await readFile("doc.tex");
    expect(result.path).toBe("doc.tex");
    expect(result.content).toBe("\\documentclass{article}");
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/files/read/doc.tex"));
  });

  it("lança erro quando o arquivo não existe", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 404 });
    await expect(readFile("ghost.tex")).rejects.toThrow("Failed to read file: ghost.tex");
  });
});

describe("saveFile", () => {
  it("faz put com content-type json e body correto", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await saveFile("doc.tex", "new content");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/files/write/doc.tex"),
      expect.objectContaining({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "new content" }),
      })
    );
  });

  it("lança erro quando a api rejeita a escrita", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 403 });
    await expect(saveFile("evil.tex", "x")).rejects.toThrow("Failed to save file: evil.tex");
  });
});

describe("compileFile", () => {
  it("retorna resultado da compilação com sucesso", async () => {
    const result = { success: true, pdf_path: "doc.pdf", output: "ok", errors: "", return_code: 0 };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(result) });

    const response = await compileFile("doc.tex");
    expect(response.success).toBe(true);
    expect(response.pdf_path).toBe("doc.pdf");
  });

  it("retorna detalhes do erro quando compilação falha", async () => {
    const detail = { success: false, errors: "undefined control sequence", output: "", return_code: 1 };
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ detail }),
    });

    const response = await compileFile("bad.tex");
    expect(response.success).toBe(false);
    expect(response.errors).toBe("undefined control sequence");
  });

  it("envia file_path no body do post", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, pdf_path: "x.pdf", output: "", errors: "", return_code: 0 }),
    });

    await compileFile("chapters/ch1.tex");

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/compile/"),
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ file_path: "chapters/ch1.tex" }),
      })
    );
  });
});

describe("getPdfUrl", () => {
  it("constrói url correta para o pdf", () => {
    const url = getPdfUrl("output.pdf");
    expect(url).toContain("/api/compile/pdf/output.pdf");
  });

  it("preserva subdiretórios no path", () => {
    const url = getPdfUrl("chapters/ch1.pdf");
    expect(url).toContain("/api/compile/pdf/chapters/ch1.pdf");
  });
});
