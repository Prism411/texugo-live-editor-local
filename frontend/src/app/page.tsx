"use client";

import dynamic from "next/dynamic";
import { Terminal, X } from "lucide-react";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import { useEditor } from "@/hooks/useEditor";
import type { EditorStatus } from "@/types";
import styles from "./page.module.css";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });

const STATUS_LABELS: Record<EditorStatus, string> = {
  idle: "pronto",
  saved: "salvo",
  compiled: "compilado",
  error: "erro",
};

const STATUS_STYLES: Record<EditorStatus, string> = {
  idle: "",
  saved: styles.statusSuccess,
  compiled: styles.statusSuccess,
  error: styles.statusError,
};

export default function Home() {
  const editor = useEditor();

  const statusLabel =
    editor.status === "idle" && editor.hasUnsavedChanges
      ? "não salvo"
      : STATUS_LABELS[editor.status];

  const statusStyle =
    editor.isCompiling && editor.status === "idle"
      ? styles.statusCompiling
      : STATUS_STYLES[editor.status];

  return (
    <div className={styles.app}>
      <Toolbar
        activeFile={editor.activeFile}
        isCompiling={editor.isCompiling}
        hasUnsavedChanges={editor.hasUnsavedChanges}
        pdfUrl={editor.pdfUrl}
        onCompile={editor.handleCompile}
        onSave={editor.handleSave}
        onRefreshTree={editor.loadTree}
      />

      <div className={styles.mainContent}>
        <FileExplorer
          tree={editor.tree}
          activeFile={editor.activeFile}
          onFileSelect={editor.handleFileSelect}
        />

        <div className={styles.editorPanel}>
          {editor.activeFile ? (
            <Editor
              content={editor.content}
              onChange={editor.setContent}
              onSave={editor.handleSave}
            />
          ) : (
            <div className={styles.placeholder}>
              selecione um arquivo para editar
            </div>
          )}
        </div>

        <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
      </div>

      {editor.logVisible && (
        <div className={editor.logIsError ? styles.logPanelError : styles.logPanel}>
          <div className={styles.logHeader}>
            <span>console</span>
            <button className={styles.logClose} onClick={editor.toggleLog} title="fechar console">
              <X size={14} />
            </button>
          </div>
          <div className={styles.logContent}>
            {editor.log || "sem output"}
          </div>
        </div>
      )}

      <div className={styles.statusBar}>
        <span className={statusStyle}>{statusLabel}</span>
        <div className={styles.statusRight}>
          <button
            className={styles.statusToggle}
            onClick={editor.toggleLog}
            title={editor.logVisible ? "fechar console" : "abrir console"}
          >
            <Terminal size={12} />
          </button>
          <span>{editor.activeFile || ""}</span>
        </div>
      </div>
    </div>
  );
}
