import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Toolbar from "../Toolbar";

const defaultProps = {
  activeFile: null as string | null,
  isCompiling: false,
  hasUnsavedChanges: false,
  pdfUrl: null as string | null,
  onCompile: vi.fn(),
  onSave: vi.fn(),
  onRefreshTree: vi.fn(),
};

describe("Toolbar", () => {
  it("mostra 'nenhum arquivo aberto' quando não há arquivo ativo", () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByText(/nenhum arquivo aberto/)).toBeInTheDocument();
  });

  it("mostra o nome do arquivo ativo", () => {
    render(<Toolbar {...defaultProps} activeFile="main.tex" />);
    expect(screen.getByText(/main\.tex/)).toBeInTheDocument();
  });

  it("mostra indicador * quando há alterações não salvas", () => {
    render(<Toolbar {...defaultProps} activeFile="doc.tex" hasUnsavedChanges={true} />);
    expect(screen.getByText(/doc\.tex \*/)).toBeInTheDocument();
  });

  it("botão salvar está desabilitado sem arquivo ativo", () => {
    render(<Toolbar {...defaultProps} />);
    const saveBtn = screen.getByTitle("salvar (Ctrl+S)");
    expect(saveBtn).toBeDisabled();
  });

  it("botão salvar está desabilitado sem alterações", () => {
    render(<Toolbar {...defaultProps} activeFile="doc.tex" hasUnsavedChanges={false} />);
    const saveBtn = screen.getByTitle("salvar (Ctrl+S)");
    expect(saveBtn).toBeDisabled();
  });

  it("botão salvar está habilitado com alterações não salvas", () => {
    render(<Toolbar {...defaultProps} activeFile="doc.tex" hasUnsavedChanges={true} />);
    const saveBtn = screen.getByTitle("salvar (Ctrl+S)");
    expect(saveBtn).not.toBeDisabled();
  });

  it("botão compilar está desabilitado para arquivos não-tex", () => {
    render(<Toolbar {...defaultProps} activeFile="readme.md" />);
    const compileBtn = screen.getByTitle("compilar (Ctrl+Enter)");
    expect(compileBtn).toBeDisabled();
  });

  it("botão compilar mostra 'compilando...' durante compilação", () => {
    render(<Toolbar {...defaultProps} activeFile="doc.tex" isCompiling={true} />);
    expect(screen.getByText("compilando...")).toBeInTheDocument();
  });

  it("chama onSave ao clicar no botão salvar", () => {
    const onSave = vi.fn();
    render(<Toolbar {...defaultProps} activeFile="doc.tex" hasUnsavedChanges={true} onSave={onSave} />);
    fireEvent.click(screen.getByTitle("salvar (Ctrl+S)"));
    expect(onSave).toHaveBeenCalledOnce();
  });

  it("chama onCompile ao clicar no botão compilar", () => {
    const onCompile = vi.fn();
    render(<Toolbar {...defaultProps} activeFile="doc.tex" onCompile={onCompile} />);
    fireEvent.click(screen.getByTitle("compilar (Ctrl+Enter)"));
    expect(onCompile).toHaveBeenCalledOnce();
  });

  it("mostra link de download quando pdfUrl está disponível", () => {
    render(<Toolbar {...defaultProps} pdfUrl="http://test/api/compile/pdf/doc.pdf" />);
    const link = screen.getByTitle("baixar pdf");
    expect(link).toHaveAttribute("href", "http://test/api/compile/pdf/doc.pdf");
    expect(link).toHaveAttribute("download");
  });

  it("não mostra link de download sem pdf", () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.queryByTitle("baixar pdf")).not.toBeInTheDocument();
  });

  it("chama onRefreshTree ao clicar no botão de atualizar", () => {
    const onRefresh = vi.fn();
    render(<Toolbar {...defaultProps} onRefreshTree={onRefresh} />);
    fireEvent.click(screen.getByTitle("atualizar árvore de arquivos"));
    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
