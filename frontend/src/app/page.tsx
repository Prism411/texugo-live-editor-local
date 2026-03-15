"use client";

import { useState, useCallback } from "react";
import type { TextSelection } from "@/components/Editor";
import dynamic from "next/dynamic";
import { Terminal, X, Home, MessageSquare, GitBranch } from "lucide-react";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import ProjectList from "@/components/ProjectList";
import FolderBrowser from "@/components/FolderBrowser";
import SettingsPanel from "@/components/SettingsPanel";
import AnnotationsPanel from "@/components/AnnotationsPanel";
import GitPanel from "@/components/GitPanel";
import { useEditor } from "@/hooks/useEditor";
import { useWorkspace } from "@/hooks/useWorkspace";
import { usePreferences } from "@/hooks/usePreferences";
import { useAnnotations } from "@/hooks/useAnnotations";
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
  const { prefs, updatePref, updateSyntaxColor, updateThemeColor, resetDefaults } = usePreferences();
  const editor = useEditor({
    compileMode: prefs.compileMode,
    autoCompileDelay: prefs.autoCompileDelay,
    fontSize: prefs.fontSize,
    compileOnOpen: prefs.compileOnOpen,
  });
  const ann = useAnnotations();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gitVisible, setGitVisible] = useState(false);
  const [pendingSelection, setPendingSelection] = useState<TextSelection | null>(null);

  const handleAnnotate = useCallback((selection: TextSelection) => {
    setPendingSelection(selection);
    if (!ann.visible) ann.toggle();
  }, [ann]);

  const statusLabel =
    editor.status === "idle" && editor.hasUnsavedChanges
      ? "não salvo"
      : STATUS_LABELS[editor.status];

  const statusStyle =
    editor.isCompiling && editor.status === "idle"
      ? styles.statusCompiling
      : STATUS_STYLES[editor.status];

  const handleOpenProject = async (path: string) => {
    await ws.openProject(path);
    await editor.loadTree();
    ann.loadAnnotations();
    if (ws.createdFromTemplate) {
      setTimeout(() => editor.handleFileSelect("main.tex"), 200);
    }
  };

  if (ws.view === "home") {
    return (
      <div className={styles.app}>
        <ProjectList
          recentProjects={ws.recentProjects}
          onOpenProject={handleOpenProject}
          onBrowse={() => ws.startBrowse(prefs.defaultWorkspace || undefined)}
          onRemoveRecent={ws.removeRecent}
          onUseTemplate={(id) => ws.startBrowseForTemplate(id)}
        />
        {ws.isBrowsing && ws.browseResult && (
          <FolderBrowser
            browseResult={ws.browseResult}
            onNavigate={(path) => ws.startBrowse(path)}
            onSelect={handleOpenProject}
            onClose={ws.closeBrowse}
            title={ws.isBrowsing ? "selecionar pasta" : undefined}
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
        onOpenSettings={() => setSettingsOpen(true)}
        extraLeft={
          <button className={styles.homeBtn} onClick={ws.goHome} title="voltar à homepage">
            <Home size={14} />
          </button>
        }
      />

      <div className={styles.mainContent}>
        <div className={styles.sidebar}>
          <FileExplorer
            tree={editor.tree}
            activeFile={editor.activeFile}
            onFileSelect={editor.handleFileSelect}
          />
        </div>

        <div className={styles.editorPanel}>
          {editor.activeFile ? (
            <Editor
              content={editor.content}
              onChange={editor.setContent}
              onSave={editor.handleSave}
              onAnnotate={handleAnnotate}
              annotations={ann.annotations}
              fontSize={prefs.fontSize}
              syntaxColors={prefs.syntaxColors}
            />
          ) : (
            <div className={styles.placeholder}>
              selecione um arquivo para editar
            </div>
          )}
        </div>

        <div className={styles.pdfPanel}>
          <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
        </div>

        {gitVisible && (
          <GitPanel onLog={editor.updateLog} />
        )}

        {ann.visible && (
          <AnnotationsPanel
            annotations={ann.annotations}
            currentFile={editor.activeFile}
            pendingSelection={pendingSelection}
            onAdd={(comment, line, selectedText) => {
              if (editor.activeFile) {
                ann.addAnnotation(editor.activeFile, `${comment}\n---\n"${selectedText.slice(0, 200)}"`, line);
              }
            }}
            onResolve={ann.resolve}
            onDelete={ann.remove}
            onClearSelection={() => setPendingSelection(null)}
          />
        )}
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
        <div className={styles.statusLeft}>
          <span className={statusStyle}>{statusLabel}</span>
          <span className={styles.statusMode}>{prefs.compileMode}</span>
          {ann.user && <span className={styles.statusUser}>{ann.user.name}</span>}
        </div>
        <div className={styles.statusRight}>
          <button className={styles.statusToggle} onClick={() => setGitVisible((v) => !v)}
            title={gitVisible ? "fechar git" : "abrir git"}>
            <GitBranch size={12} />
          </button>
          <button className={styles.statusToggle} onClick={ann.toggle}
            title={ann.visible ? "fechar anotações" : "abrir anotações"}>
            <MessageSquare size={12} />
          </button>
          <button className={styles.statusToggle} onClick={editor.toggleLog}
            title={editor.logVisible ? "fechar console" : "abrir console"}>
            <Terminal size={12} />
          </button>
          <span>{editor.activeFile || ""}</span>
        </div>
      </div>

      {settingsOpen && (
        <SettingsPanel
          prefs={prefs}
          onUpdatePref={updatePref}
          onUpdateSyntaxColor={updateSyntaxColor}
          onUpdateThemeColor={updateThemeColor}
          onResetDefaults={resetDefaults}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
