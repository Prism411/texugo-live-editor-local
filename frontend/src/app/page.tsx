"use client";

import dynamic from "next/dynamic";
import { Panel, PanelGroup } from "react-resizable-panels";
import { Terminal, X, Home } from "lucide-react";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import ResizeHandle from "@/components/ResizeHandle";
import ProjectList from "@/components/ProjectList";
import FolderBrowser from "@/components/FolderBrowser";
import { useEditor } from "@/hooks/useEditor";
import { useWorkspace } from "@/hooks/useWorkspace";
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

export default function HomePage() {
  const ws = useWorkspace();
  const editor = useEditor();

  const statusLabel =
    editor.status === "idle" && editor.hasUnsavedChanges
      ? "não salvo"
      : STATUS_LABELS[editor.status];

  const statusStyle =
    editor.isCompiling && editor.status === "idle"
      ? styles.statusCompiling
      : STATUS_STYLES[editor.status];

  if (ws.view === "home") {
    return (
      <div className={styles.app}>
        <ProjectList
          recentProjects={ws.recentProjects}
          onOpenProject={(path) => {
            ws.openProject(path).then(() => editor.loadTree());
          }}
          onBrowse={() => ws.startBrowse()}
          onRemoveRecent={ws.removeRecent}
        />
        {ws.isBrowsing && ws.browseResult && (
          <FolderBrowser
            browseResult={ws.browseResult}
            onNavigate={(path) => ws.startBrowse(path)}
            onSelect={(path) => {
              ws.openProject(path).then(() => editor.loadTree());
            }}
            onClose={ws.closeBrowse}
          />
        )}
      </div>
    );
  }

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
        extraLeft={
          <button className={styles.homeBtn} onClick={ws.goHome} title="voltar à homepage">
            <Home size={14} />
          </button>
        }
      />

      <PanelGroup direction="vertical" autoSaveId="texugo-vertical">
        <Panel defaultSize={80} minSize={40}>
          <PanelGroup direction="horizontal" autoSaveId="texugo-horizontal">
            <Panel defaultSize={15} minSize={8} maxSize={30}>
              <FileExplorer
                tree={editor.tree}
                activeFile={editor.activeFile}
                onFileSelect={editor.handleFileSelect}
              />
            </Panel>

            <ResizeHandle />

            <Panel defaultSize={45} minSize={20}>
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
            </Panel>

            <ResizeHandle />

            <Panel defaultSize={40} minSize={15}>
              <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
            </Panel>
          </PanelGroup>
        </Panel>

        {editor.logVisible && (
          <>
            <ResizeHandle direction="vertical" />
            <Panel defaultSize={20} minSize={5} maxSize={50}>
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
            </Panel>
          </>
        )}
      </PanelGroup>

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
