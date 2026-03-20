import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Toolbar from "../Toolbar";

const defaultProps = {
  activeFile: null as string | null,
  isCompiling: false,
  hasUnsavedChanges: false,
  hasExternalChange: false,
  onCompile: vi.fn(),
  onSave: vi.fn(),
  onRefreshTree: vi.fn(),
  onReloadFromDisk: vi.fn(),
  onOpenSettings: vi.fn(),
  onToggleGit: vi.fn(),
  onToggleAnnotations: vi.fn(),
  onToggleConsole: vi.fn(),
  gitVisible: false,
  annotationsVisible: false,
  consoleVisible: false,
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

  it("chama onRefreshTree ao clicar no botão de atualizar", () => {
    const onRefresh = vi.fn();
    render(<Toolbar {...defaultProps} onRefreshTree={onRefresh} />);
    fireEvent.click(screen.getByTitle("atualizar árvore"));
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("chama onOpenSettings ao clicar no botão de configurações", () => {
    const onSettings = vi.fn();
    render(<Toolbar {...defaultProps} onOpenSettings={onSettings} />);
    fireEvent.click(screen.getByTitle("configurações"));
    expect(onSettings).toHaveBeenCalledOnce();
  });

  it("mostra nome do projeto quando fornecido", () => {
    render(<Toolbar {...defaultProps} projectName="meu-projeto" />);
    expect(screen.getByText("meu-projeto")).toBeInTheDocument();
  });

  it("mostra botão de reset layout quando há painéis flutuantes", () => {
    const onReset = vi.fn();
    render(<Toolbar {...defaultProps} hasFloatingPanels={true} onResetLayout={onReset} />);
    const resetBtn = screen.getByTitle("resetar layout padrão");
    expect(resetBtn).toBeInTheDocument();
    fireEvent.click(resetBtn);
    expect(onReset).toHaveBeenCalledOnce();
  });

  it("não mostra botão de reset quando tudo está acoplado", () => {
    render(<Toolbar {...defaultProps} hasFloatingPanels={false} />);
    expect(screen.queryByTitle("resetar layout padrão")).not.toBeInTheDocument();
  });

  it("tem botão para desacoplar arquivos", () => {
    const onFloat = vi.fn();
    render(<Toolbar {...defaultProps} onFloatPanel={onFloat} />);
    fireEvent.click(screen.getByTitle("desacoplar/acoplar arquivos"));
    expect(onFloat).toHaveBeenCalledWith("files");
  });

  it("tem botão para desacoplar editor", () => {
    const onFloat = vi.fn();
    render(<Toolbar {...defaultProps} onFloatPanel={onFloat} />);
    fireEvent.click(screen.getByTitle("desacoplar/acoplar editor"));
    expect(onFloat).toHaveBeenCalledWith("editor");
  });

  it("chama onReloadFromDisk ao clicar no botão de reload", () => {
    const onReload = vi.fn();
    render(<Toolbar {...defaultProps} activeFile="doc.tex" onReloadFromDisk={onReload} />);
    fireEvent.click(screen.getByTitle("recarregar arquivo do disco"));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it("botão salvar desabilitado durante conflito externo", () => {
    render(<Toolbar {...defaultProps} activeFile="doc.tex" hasUnsavedChanges={true} hasExternalChange={true} />);
    const saveBtn = screen.getByTitle("resolva o conflito externo antes de salvar");
    expect(saveBtn).toBeDisabled();
  });
});
