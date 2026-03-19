import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchFileTree, readFile, saveFile, VersionConflictError, compileFile, getPdfUrl, deployTemplate } from "../api";

const mockFetch = vi.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

/** Helper: resposta HTTP de erro com status e statusText. */
function errorResponse(status: number, statusText = "Error") {
  return { ok: false, status, statusText };
}

describe("fetchFileTree", () => {
  it("retorna árvore de arquivos quando a api responde com sucesso", async () => {
    const tree = [{ name: "main.tex", path: "main.tex", type: "file" }];
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(tree) });

    const result = await fetchFileTree();
    expect(result).toEqual(tree);
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining("/api/files/tree"));
  });

  it("lança erro com status HTTP quando a api falha", async () => {
    mockFetch.mockResolvedValue(errorResponse(500, "Internal Server Error"));
    await expect(fetchFileTree()).rejects.toThrow("fetchFileTree: 500 Internal Server Error");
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

  it("lança erro com contexto do arquivo quando não existe", async () => {
    mockFetch.mockResolvedValue(errorResponse(404, "Not Found"));
    await expect(readFile("ghost.tex")).rejects.toThrow("readFile(ghost.tex): 404 Not Found");
  });
});

describe("saveFile", () => {
  it("faz put com content-type json e body correto", async () => {
    const saveResult = { path: "doc.tex", saved: true, version: 1 };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(saveResult) });

    const result = await saveFile("doc.tex", "new content");

    expect(result.version).toBe(1);
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/files/write/doc.tex"),
      expect.objectContaining({
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "new content" }),
      })
    );
  });

  it("envia base_version quando fornecido", async () => {
    const saveResult = { path: "doc.tex", saved: true, version: 4 };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(saveResult) });

    await saveFile("doc.tex", "content", 3);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/files/write/doc.tex"),
      expect.objectContaining({
        body: JSON.stringify({ content: "content", base_version: 3 }),
      })
    );
  });

  it("lança VersionConflictError em 409", async () => {
    mockFetch.mockResolvedValue({
      ok: false, status: 409, statusText: "Conflict",
      json: () => Promise.resolve({ detail: { message: "conflict", current_version: 5 } }),
    });
    await expect(saveFile("doc.tex", "x", 3)).rejects.toThrow("Version conflict");
  });

  it("lança erro com contexto quando a api rejeita a escrita", async () => {
    mockFetch.mockResolvedValue(errorResponse(403, "Forbidden"));
    await expect(saveFile("evil.tex", "x")).rejects.toThrow("saveFile(evil.tex): 403 Forbidden");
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

describe("deployTemplate", () => {
  it("faz POST para deploy do template", async () => {
    const result = { deployed: true, files: ["main.tex", "references.bib"] };
    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(result) });

    const response = await deployTemplate("simple");
    expect(response.deployed).toBe(true);
    expect(response.files).toContain("main.tex");
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("/api/templates/simple/deploy"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("lança erro com id do template quando falha", async () => {
    mockFetch.mockResolvedValue(errorResponse(404, "Not Found"));
    await expect(deployTemplate("nao_existe")).rejects.toThrow("deployTemplate(nao_existe): 404 Not Found");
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
