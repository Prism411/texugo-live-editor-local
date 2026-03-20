"use client";

import type { ReactNode } from "react";
import { Play, Save, RotateCcw, Settings, GitBranch, MessageSquare, Terminal, Plus, ScrollText, FolderTree, Code2, LayoutDashboard, HardDriveDownload } from "lucide-react";
import TexugoIcon from "./TexugoIcon";
import styles from "./Toolbar.module.css";

interface ToolbarProps {
  activeFile: string | null;
  isCompiling: boolean;
  hasUnsavedChanges: boolean;
  hasExternalChange: boolean;
  projectName?: string;
  onCompile: () => void;
  onSave: () => void;
  onRefreshTree: () => void;
  onReloadFromDisk: () => void;
  onOpenSettings: () => void;
  onToggleGit: () => void;
  onToggleAnnotations: () => void;
  onToggleConsole: () => void;
  onFloatPanel?: (id: string) => void;
  onNewTerminal?: () => void;
  onResetLayout?: () => void;
  gitVisible: boolean;
  annotationsVisible: boolean;
  consoleVisible: boolean;
  hasFloatingPanels?: boolean;
  extraLeft?: ReactNode;
}

export default function Toolbar({
  activeFile,
  isCompiling,
  hasUnsavedChanges,
  hasExternalChange,
  projectName,
  onCompile,
  onSave,
  onRefreshTree,
  onReloadFromDisk,
  onOpenSettings,
  onToggleGit,
  onToggleAnnotations,
  onToggleConsole,
  onFloatPanel,
  onNewTerminal,
  onResetLayout,
  gitVisible,
  annotationsVisible,
  consoleVisible,
  hasFloatingPanels,
  extraLeft,
}: ToolbarProps) {
  return (
    <div className={styles.toolbar}>
      {extraLeft}
      <TexugoIcon size={24} />
      <span className={styles.title}>texugo</span>

      {projectName && <span className={styles.projectName}>{projectName}</span>}

      <span className={styles.filePath}>
        {activeFile || "nenhum arquivo aberto"}
        {hasUnsavedChanges && " *"}
      </span>

      <button className={styles.btn} onClick={onRefreshTree} title="atualizar árvore">
        <RotateCcw size={14} />
      </button>

      <button
        className={hasExternalChange ? styles.btnWarning : styles.btn}
        onClick={onReloadFromDisk}
        disabled={!activeFile}
        title="recarregar arquivo do disco"
      >
        <HardDriveDownload size={14} />
      </button>

      <button
        className={styles.btn}
        onClick={onSave}
        disabled={!activeFile || !hasUnsavedChanges || hasExternalChange}
        title={hasExternalChange ? "resolva o conflito externo antes de salvar" : "salvar (Ctrl+S)"}
      >
        <Save size={14} />
      </button>

      <button
        className={styles.btnPrimary}
        onClick={onCompile}
        disabled={!activeFile || isCompiling || !activeFile.endsWith(".tex") || hasExternalChange}
        title={hasExternalChange ? "resolva o conflito externo antes de compilar" : "compilar (Ctrl+Enter)"}
      >
        <Play size={14} />
        {isCompiling ? "compilando..." : "compilar"}
      </button>

      <div className={styles.separator} />

      <button
        className={styles.toggleBtn}
        onClick={() => onFloatPanel?.("files")}
        title="desacoplar/acoplar arquivos"
      >
        <FolderTree size={14} />
      </button>

      <button
        className={styles.toggleBtn}
        onClick={() => onFloatPanel?.("editor")}
        title="desacoplar/acoplar editor"
      >
        <Code2 size={14} />
      </button>

      <button
        className={`${styles.toggleBtn} ${gitVisible ? styles.toggleActive : ""}`}
        onClick={onToggleGit}
        onDoubleClick={() => onFloatPanel?.("git")}
        title="git (duplo-clique: desacoplar)"
      >
        <GitBranch size={14} />
      </button>

      <button
        className={`${styles.toggleBtn} ${annotationsVisible ? styles.toggleActive : ""}`}
        onClick={onToggleAnnotations}
        onDoubleClick={() => onFloatPanel?.("annotations")}
        title="anotações (duplo-clique: desacoplar)"
      >
        <MessageSquare size={14} />
      </button>

      <button
        className={`${styles.toggleBtn} ${consoleVisible ? styles.toggleActive : ""}`}
        onClick={onToggleConsole}
        onDoubleClick={() => onFloatPanel?.("console")}
        title="log de compilação (duplo-clique: desacoplar)"
      >
        <ScrollText size={14} />
      </button>

      {onNewTerminal && (
        <button className={styles.toggleBtn} onClick={onNewTerminal} title="novo terminal">
          <Plus size={10} /><Terminal size={14} />
        </button>
      )}

      {hasFloatingPanels && onResetLayout && (
        <button className={styles.resetBtn} onClick={onResetLayout} title="resetar layout padrão">
          <LayoutDashboard size={14} />
        </button>
      )}

      <button className={styles.btn} onClick={onOpenSettings} title="configurações">
        <Settings size={14} />
      </button>
    </div>
  );
}
