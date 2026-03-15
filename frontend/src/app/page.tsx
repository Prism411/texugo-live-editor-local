"use client";

import { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { X, Home, ScrollText } from "lucide-react";
import PanelHeader from "@/components/PanelHeader";
import type { TextSelection } from "@/components/Editor";
import AnnotationPopup from "@/components/AnnotationPopup";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import ProjectList from "@/components/ProjectList";
import FolderBrowser from "@/components/FolderBrowser";
import SettingsPanel from "@/components/SettingsPanel";
import AnnotationsPanel from "@/components/AnnotationsPanel";
import GitPanel from "@/components/GitPanel";
import TerminalPanel from "@/components/TerminalPanel";
import FloatingWindow from "@/components/FloatingWindow";
import { useEditor } from "@/hooks/useEditor";
import { useWorkspace } from "@/hooks/useWorkspace";
import { usePreferences } from "@/hooks/usePreferences";
import { useAnnotations } from "@/hooks/useAnnotations";
import { useFileSync } from "@/hooks/useFileSync";
import { useFloatingPanels } from "@/hooks/useFloatingPanels";
import type { EditorStatus, Annotation } from "@/types";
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
  const ann = useAnnotations(prefs.userName);
  const fp = useFloatingPanels();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gitVisible, setGitVisible] = useState(false);
  const [browsingForSettings, setBrowsingForSettings] = useState(false);
  const [pendingSelection, setPendingSelection] = useState<TextSelection | null>(null);
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);
  const [hoveredAnnotation, setHoveredAnnotation] = useState<Annotation | null>(null);
  const [hoverPos, setHoverPos] = useState<{ top: number; left: number } | null>(null);
  const [scrollToPos, setScrollToPos] = useState<number | null>(null);
  const [terminals, setTerminals] = useState<{ id: string; x: number; y: number; w: number; h: number }[]>([]);
  const addTerminal = useCallback(() => {
    setTerminals((prev) => [...prev, {
      id: `${prev.length + 1}`,
      x: 120 + prev.length * 30,
      y: 120 + prev.length * 30,
      w: 600, h: 350,
    }]);
  }, []);
  const removeTerminal = useCallback((id: string) => {
    setTerminals((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const updateTerminal = useCallback((id: string, update: Partial<{ x: number; y: number; w: number; h: number }>) => {
    setTerminals((prev) => prev.map((t) => t.id === id ? { ...t, ...update } : t));
  }, []);

  useFileSync({
    enabled: ws.view === "editor",
    onFileChanged: (path, event) => editor.handleExternalChange(path, event),
    onTreeChanged: () => editor.loadTree(),
  });

  const handleAnnotate = useCallback((selection: TextSelection) => {
    setPendingSelection(selection);
    setHoveredAnnotation(null);
    setPopupPos({ top: selection.screenY, left: selection.screenX });
  }, []);

  const handleAnnotationHover = useCallback((a: Annotation | null, pos: { top: number; left: number }) => {
    if (a && !pendingSelection) {
      setHoveredAnnotation(a);
      setHoverPos(pos);
    }
  }, [pendingSelection]);

  const statusLabel =
    editor.status === "idle" && editor.hasUnsavedChanges
      ? "não salvo"
      : STATUS_LABELS[editor.status];

  const statusStyle =
    editor.isCompiling && editor.status === "idle"
      ? styles.statusCompiling
      : STATUS_STYLES[editor.status];

  const settingsPanelProps = {
    prefs,
    onUpdatePref: updatePref,
    onUpdateSyntaxColor: updateSyntaxColor,
    onUpdateThemeColor: updateThemeColor,
    onResetDefaults: resetDefaults,
    onBrowseDefaultWorkspace: () => {
      setSettingsOpen(false);
      setBrowsingForSettings(true);
      ws.startBrowse(prefs.defaultWorkspace || undefined);
    },
    onClose: () => setSettingsOpen(false),
  };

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
          onOpenSettings={() => setSettingsOpen(true)}
          defaultWorkspace={prefs.defaultWorkspace}
        />
        {ws.isBrowsing && ws.browseResult && !browsingForSettings && (
          <FolderBrowser
            browseResult={ws.browseResult}
            onNavigate={(path) => ws.startBrowse(path)}
            onSelect={handleOpenProject}
            onClose={ws.closeBrowse}
            title="selecionar pasta"
          />
        )}
        {ws.isBrowsing && ws.browseResult && browsingForSettings && (
          <FolderBrowser
            browseResult={ws.browseResult}
            onNavigate={(path) => ws.startBrowse(path)}
            onSelect={(path) => {
              updatePref("defaultWorkspace", path);
              ws.closeBrowse();
              setBrowsingForSettings(false);
              setSettingsOpen(true);
            }}
            onClose={() => { ws.closeBrowse(); setBrowsingForSettings(false); setSettingsOpen(true); }}
            title="selecionar pasta padrão de projetos"
          />
        )}
        {settingsOpen && (
          <SettingsPanel {...settingsPanelProps} />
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
        projectName={ws.workspace?.name}
        onCompile={editor.handleCompile}
        onSave={editor.handleSave}
        onRefreshTree={editor.loadTree}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleGit={() => setGitVisible((v) => !v)}
        onToggleAnnotations={ann.toggle}
        onToggleConsole={editor.toggleLog}
        onFloatPanel={(id) => fp.toggleMode(id as "git" | "annotations" | "console" | "pdf")}
        onNewTerminal={addTerminal}
        gitVisible={gitVisible}
        annotationsVisible={ann.visible}
        consoleVisible={editor.logVisible}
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

        <div className={`${styles.editorPanel} ${editor.externalFlash ? styles.externalFlash : ""}`}>
          {editor.externalChange && (
            <div className={styles.externalChangeBar}>
              <span>arquivo alterado externamente</span>
              <button onClick={editor.reloadFromDisk}>recarregar</button>
              <button onClick={editor.dismissExternalChange}>manter local</button>
            </div>
          )}
          {editor.activeFile ? (
            <Editor
              content={editor.content}
              onChange={editor.setContent}
              onSave={editor.handleSave}
              onAnnotate={handleAnnotate}
              onAnnotationHover={handleAnnotationHover}
              annotations={ann.annotations}
              scrollToPos={scrollToPos}
              fontSize={prefs.fontSize}
              fontFamily={prefs.fontFamily}
              syntaxColors={prefs.syntaxColors}
              annotationColor={prefs.annotationColor}
            />
          ) : (
            <div className={styles.placeholder}>
              selecione um arquivo para editar
            </div>
          )}
        </div>

        {fp.panels.pdf.mode === "docked" && (
          <div className={styles.pdfPanel}>
            <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
          </div>
        )}

        {gitVisible && fp.panels.git.mode === "docked" && (
          <GitPanel onLog={editor.updateLog} onFloat={() => fp.toggleMode("git")} onClose={() => setGitVisible(false)} />
        )}

        {ann.visible && fp.panels.annotations.mode === "docked" && (
          <AnnotationsPanel
            annotations={ann.annotations}
            currentFile={editor.activeFile}
            pendingSelection={pendingSelection}
            onAdd={(comment, selection) => {
              if (editor.activeFile && selection) {
                ann.addAnnotation(editor.activeFile, comment, {
                  line: selection.lineFrom,
                  lineEnd: selection.lineTo,
                  charFrom: selection.from,
                  charTo: selection.to,
                  selectedText: selection.text,
                });
              }
            }}
            onResolve={ann.resolve}
            onDelete={ann.remove}
            onGoTo={(pos) => setScrollToPos(pos)}
            onClearSelection={() => setPendingSelection(null)}
            onFloat={() => fp.toggleMode("annotations")}
            onDock={() => fp.toggleMode("annotations")}
            onClose={ann.toggle}
            isFloating={fp.panels.annotations.mode === "floating"}
          />
        )}
      </div>

      {editor.logVisible && fp.panels.console.mode === "docked" && (
        <div className={editor.logIsError ? styles.logPanelError : styles.logPanel}>
          <PanelHeader title="log" icon={<ScrollText size={12} />} onFloat={() => fp.toggleMode("console")} onClose={editor.toggleLog}>
            {editor.logIsError && <span style={{ color: "var(--error)", fontSize: 10 }}>erro</span>}
          </PanelHeader>
          <div className={styles.logContent}>
            {editor.log || "sem output"}
          </div>
        </div>
      )}

      <div className={styles.statusBar}>
        <span className={statusStyle}>{statusLabel}</span>
        <div className={styles.statusRight}>
          <span className={styles.statusMode}>{prefs.compileMode}</span>
          {ann.user && <span className={styles.statusUser}>{ann.user.name}</span>}
          <span>{editor.activeFile || ""}</span>
        </div>
      </div>

      {popupPos && pendingSelection && (
        <AnnotationPopup
          isCreating
          selectedText={pendingSelection.text}
          top={popupPos.top}
          left={Math.min(popupPos.left, window.innerWidth - 300)}
          onCreate={(comment) => {
            if (editor.activeFile) {
              ann.addAnnotation(editor.activeFile, comment, {
                line: pendingSelection.lineFrom,
                lineEnd: pendingSelection.lineTo,
                charFrom: pendingSelection.from,
                charTo: pendingSelection.to,
                selectedText: pendingSelection.text,
              });
            }
            setPendingSelection(null);
            setPopupPos(null);
          }}
          onClose={() => { setPendingSelection(null); setPopupPos(null); }}
        />
      )}

      {hoveredAnnotation && hoverPos && !pendingSelection && (
        <AnnotationPopup
          annotation={hoveredAnnotation}
          replies={ann.annotations.filter((a) => a.parent_id === hoveredAnnotation.id)}
          top={hoverPos.top}
          left={hoverPos.left}
          onResolve={ann.resolve}
          onDelete={ann.remove}
          onReply={ann.reply}
          onClose={() => { setHoveredAnnotation(null); setHoverPos(null); }}
        />
      )}

      {/* floating panels */}
      {fp.panels.pdf.mode === "floating" && (
        <FloatingWindow {...fp.getProps("pdf")}>
          <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
        </FloatingWindow>
      )}
      {gitVisible && fp.panels.git.mode === "floating" && (
        <FloatingWindow {...fp.getProps("git")}>
          <GitPanel onLog={editor.updateLog} onFloat={() => fp.toggleMode("git")} onDock={() => fp.toggleMode("git")} onClose={() => setGitVisible(false)} isFloating />
        </FloatingWindow>
      )}
      {ann.visible && fp.panels.annotations.mode === "floating" && (
        <FloatingWindow {...fp.getProps("annotations")}>
          <AnnotationsPanel
            annotations={ann.annotations} currentFile={editor.activeFile}
            pendingSelection={pendingSelection}
            onAdd={(comment, selection) => {
              if (editor.activeFile && selection) {
                ann.addAnnotation(editor.activeFile, comment, {
                  line: selection.lineFrom, lineEnd: selection.lineTo,
                  charFrom: selection.from, charTo: selection.to, selectedText: selection.text,
                });
              }
            }}
            onResolve={ann.resolve} onDelete={ann.remove}
            onGoTo={(pos) => setScrollToPos(pos)}
            onClearSelection={() => setPendingSelection(null)}
            onFloat={() => fp.toggleMode("annotations")}
            onDock={() => fp.toggleMode("annotations")}
            onClose={ann.toggle}
            isFloating
          />
        </FloatingWindow>
      )}

      {editor.logVisible && fp.panels.console.mode === "floating" && (
        <FloatingWindow {...fp.getProps("console")}>
          <div className={editor.logIsError ? styles.logPanelError : styles.logPanel} style={{ height: "100%" }}>
            <PanelHeader title="log" icon={<ScrollText size={12} />} onDock={() => fp.toggleMode("console")} onClose={editor.toggleLog} isFloating />
            <div className={styles.logContent}>
              {editor.log || "sem output"}
            </div>
          </div>
        </FloatingWindow>
      )}

      {/* terminais flutuantes */}
      {terminals.map((t) => (
        <FloatingWindow
          key={t.id}
          id={`terminal-${t.id}`}
          mode="floating"
          position={{ x: t.x, y: t.y }}
          size={{ width: t.w, height: t.h }}
          onPositionChange={(pos) => updateTerminal(t.id, pos)}
          onSizeChange={(s) => updateTerminal(t.id, { w: s.width, h: s.height })}
        >
          <TerminalPanel id={t.id} onClose={() => removeTerminal(t.id)} isFloating />
        </FloatingWindow>
      ))}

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
