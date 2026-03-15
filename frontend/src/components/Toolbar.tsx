"use client";

import { Play, Save, Download, RotateCcw } from "lucide-react";

interface ToolbarProps {
  activeFile: string | null;
  isCompiling: boolean;
  hasUnsavedChanges: boolean;
  pdfUrl: string | null;
  onCompile: () => void;
  onSave: () => void;
  onRefreshTree: () => void;
}

export default function Toolbar({
  activeFile,
  isCompiling,
  hasUnsavedChanges,
  pdfUrl,
  onCompile,
  onSave,
  onRefreshTree,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <span className="toolbar-title">texugo</span>

      <span className="toolbar-file">
        {activeFile || "nenhum arquivo aberto"}
        {hasUnsavedChanges && " *"}
      </span>

      <button className="toolbar-btn" onClick={onRefreshTree} title="atualizar árvore de arquivos">
        <RotateCcw size={14} />
      </button>

      <button
        className="toolbar-btn"
        onClick={onSave}
        disabled={!activeFile || !hasUnsavedChanges}
        title="salvar (Ctrl+S)"
      >
        <Save size={14} />
        salvar
      </button>

      <button
        className="toolbar-btn primary"
        onClick={onCompile}
        disabled={!activeFile || isCompiling || !activeFile.endsWith(".tex")}
        title="compilar (Ctrl+Enter)"
      >
        <Play size={14} />
        {isCompiling ? "compilando..." : "compilar"}
      </button>

      {pdfUrl && (
        <a
          className="toolbar-btn"
          href={pdfUrl}
          download
          title="baixar pdf"
        >
          <Download size={14} />
          pdf
        </a>
      )}
    </div>
  );
}
