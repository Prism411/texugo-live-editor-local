import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FileExplorer from "../FileExplorer";
import type { FileNode } from "@/types";

const sampleTree: FileNode[] = [
  { name: "main.tex", path: "main.tex", type: "file" },
  { name: "refs.bib", path: "refs.bib", type: "file" },
  {
    name: "chapters",
    path: "chapters",
    type: "directory",
    children: [
      { name: "intro.tex", path: "chapters/intro.tex", type: "file" },
    ],
  },
];

describe("FileExplorer", () => {
  it("mostra mensagem de workspace vazio quando não há arquivos", () => {
    render(<FileExplorer tree={[]} activeFile={null} onFileSelect={vi.fn()} />);
    expect(screen.getByText(/nenhum arquivo encontrado/)).toBeInTheDocument();
  });

  it("renderiza arquivos do workspace", () => {
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={vi.fn()} />);
    expect(screen.getByText("main.tex")).toBeInTheDocument();
    expect(screen.getByText("refs.bib")).toBeInTheDocument();
  });

  it("renderiza diretórios com nome correto", () => {
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={vi.fn()} />);
    expect(screen.getByText("chapters")).toBeInTheDocument();
  });

  it("diretórios raiz iniciam expandidos e mostram filhos", () => {
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={vi.fn()} />);
    // diretórios em depth=0 iniciam expandidos
    expect(screen.getByText("intro.tex")).toBeInTheDocument();
  });

  it("colapsa diretório ao clicar e esconde filhos", () => {
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={vi.fn()} />);
    expect(screen.getByText("intro.tex")).toBeInTheDocument();
    fireEvent.click(screen.getByText("chapters"));
    expect(screen.queryByText("intro.tex")).not.toBeInTheDocument();
  });

  it("chama onFileSelect com o path correto ao clicar em um arquivo", () => {
    const onSelect = vi.fn();
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={onSelect} />);
    fireEvent.click(screen.getByText("main.tex"));
    expect(onSelect).toHaveBeenCalledWith("main.tex");
  });

  it("não chama onFileSelect ao clicar em um diretório", () => {
    const onSelect = vi.fn();
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={onSelect} />);
    fireEvent.click(screen.getByText("chapters"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("mostra header 'workspace'", () => {
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={vi.fn()} />);
    expect(screen.getByText("workspace")).toBeInTheDocument();
  });

  it("chama onFileSelect com path de arquivo em subdiretório", () => {
    const onSelect = vi.fn();
    render(<FileExplorer tree={sampleTree} activeFile={null} onFileSelect={onSelect} />);
    // depth=0 já inicia expandido, então intro.tex já está visível
    fireEvent.click(screen.getByText("intro.tex"));
    expect(onSelect).toHaveBeenCalledWith("chapters/intro.tex");
  });
});
