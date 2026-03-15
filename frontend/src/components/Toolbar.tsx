"use client";

import type { ReactNode } from "react";
import { Play, Save, RotateCcw, Settings } from "lucide-react";
import TexugoIcon from "./TexugoIcon";
import styles from "./Toolbar.module.css";

interface ToolbarProps {
  activeFile: string | null;
  isCompiling: boolean;
  hasUnsavedChanges: boolean;
  pdfUrl: string | null;
  onCompile: () => void;
  onSave: () => void;
  onRefreshTree: () => void;
  onOpenSettings: () => void;
  extraLeft?: ReactNode;
}

export default function Toolbar({
  activeFile,
  isCompiling,
  hasUnsavedChanges,
  onCompile,
  onSave,
  onRefreshTree,
  onOpenSettings,
  extraLeft,
}: ToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {extraLeft}
      <TexugoIcon size={24} />
      <span className={styles.title}>texugo</span>

      <span className={styles.filePath}>
        {activeFile || "nenhum arquivo aberto"}
        {hasUnsavedChanges && " *"}
      </span>

      <button className={styles.btn} onClick={onRefreshTree} title="atualizar árvore de arquivos">
        <RotateCcw size={14} />
      </button>

      <button
        className={styles.btn}
        onClick={onSave}
        disabled={!activeFile || !hasUnsavedChanges}
        title="salvar (Ctrl+S)"
      >
        <Save size={14} />
        salvar
      </button>

      <button
        className={styles.btnPrimary}
        onClick={onCompile}
        disabled={!activeFile || isCompiling || !activeFile.endsWith(".tex")}
        title="compilar (Ctrl+Enter)"
      >
        <Play size={14} />
        {isCompiling ? "compilando..." : "compilar"}
      </button>

      <button className={styles.btn} onClick={onOpenSettings} title="configurações">
        <Settings size={14} />
      </button>
    </div>
  );
}
