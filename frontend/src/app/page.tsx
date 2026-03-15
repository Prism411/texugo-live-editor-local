"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Terminal, X, Home, MessageSquare } from "lucide-react";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import ProjectList from "@/components/ProjectList";
import FolderBrowser from "@/components/FolderBrowser";
import SettingsPanel from "@/components/SettingsPanel";
import AnnotationsPanel from "@/components/AnnotationsPanel";
import { useEditor } from "@/hooks/useEditor";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useSettings } from "@/hooks/useSettings";
import { useAnnotations } from "@/hooks/useAnnotations";
import { fetchTemplate, saveFile } from "@/lib/api";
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
  const { settings, updateSetting } = useSettings();
  const editor = useEditor(settings);
  const ann = useAnnotations();
  const [settingsOpen, setSettingsOpen] = useState(false);

  const statusLabel =
    editor.status === "idle" && editor.hasUnsavedChanges
      ? "não salvo"
      : STATUS_LABELS[editor.status];

  const statusStyle =
    editor.isCompiling && editor.status === "idle"
      ? styles.statusCompiling
      : STATUS_STYLES[editor.status];

  const handleUseTemplate = async (templateId: string) => {
    try {
      const tpl = await fetchTemplate(templateId);
      await saveFile("main.tex", tpl.content);
      await ws.openProject((await import("@/lib/api")).then ? "." : ".");
      editor.loadTree();
      editor.handleFileSelect("main.tex");
    } catch {
      /* silently fail */
    }
  };

  if (ws.view === "home") {
    return (
      <div className={styles.app}>
        <ProjectList
          recentProjects={ws.recentProjects}
          onOpenProject={(path) => {
            ws.openProject(path).then(() => {
              editor.loadTree();
              ann.loadAnnotations();
            });
          }}
          onBrowse={() => ws.startBrowse()}
          onRemoveRecent={ws.removeRecent}
          onUseTemplate={handleUseTemplate}
        />
        {ws.isBrowsing && ws.browseResult && (
          <FolderBrowser
            browseResult={ws.browseResult}
            onNavigate={(path) => ws.startBrowse(path)}
            onSelect={(path) => {
              ws.openProject(path).then(() => {
                editor.loadTree();
                ann.loadAnnotations();
              });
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
              fontSize={settings.fontSize}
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

        {ann.visible && (
          <AnnotationsPanel
            annotations={ann.annotations}
            currentFile={editor.activeFile}
            onAdd={(text, line) => {
              if (editor.activeFile) ann.addAnnotation(editor.activeFile, text, line);
            }}
            onResolve={ann.resolve}
            onDelete={ann.remove}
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
          <span className={styles.statusMode}>{settings.compileMode}</span>
          {ann.user && <span className={styles.statusUser}>{ann.user.name}</span>}
        </div>
        <div className={styles.statusRight}>
          <button
            className={styles.statusToggle}
            onClick={ann.toggle}
            title={ann.visible ? "fechar anotações" : "abrir anotações"}
          >
            <MessageSquare size={12} />
          </button>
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

      {settingsOpen && (
        <SettingsPanel
          settings={settings}
          onUpdate={updateSetting}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
