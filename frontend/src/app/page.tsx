"use client";

import { useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { Home, ScrollText, FolderTree, Code2 } from "lucide-react";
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
import type { PanelId } from "@/hooks/useFloatingPanels";
import type { EditorStatus, Annotation } from "@/types";
import styles from "./page.module.css";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });

/** Fonte única para label + estilo de cada status do editor. */
const STATUS_MAP: Record<EditorStatus, { label: string; style: string }> = {
  idle: { label: "pronto", style: "" },
  saved: { label: "salvo", style: styles.statusSuccess },
  compiled: { label: "compilado", style: styles.statusSuccess },
  error: { label: "erro", style: styles.statusError },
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

  const { label: statusLabel, style: statusStyle } = (() => {
    if (editor.status === "idle" && editor.hasUnsavedChanges)
      return { label: "não salvo", style: "" };
    if (editor.isCompiling && editor.status === "idle")
      return { label: STATUS_MAP.idle.label, style: styles.statusCompiling };
    return STATUS_MAP[editor.status];
  })();

  // --- shared annotation add handler (DRY: usado pelo docked e floating) ---
  const handleAnnotationAdd = useCallback((comment: string, selection: TextSelection | null) => {
    if (editor.activeFile && selection) {
      ann.addAnnotation(editor.activeFile, comment, {
        line: selection.lineFrom,
        lineEnd: selection.lineTo,
        charFrom: selection.from,
        charTo: selection.to,
        selectedText: selection.text,
      });
    }
  }, [editor.activeFile, ann]);

  const annotationsPanelProps = {
    annotations: ann.annotations,
    currentFile: editor.activeFile,
    pendingSelection,
    onAdd: handleAnnotationAdd,
    onResolve: ann.resolve,
    onDelete: ann.remove,
    onGoTo: (pos: number) => setScrollToPos(pos),
    onClearSelection: () => setPendingSelection(null),
    onFloat: () => fp.toggleMode("annotations"),
    onDock: () => fp.toggleMode("annotations"),
    onClose: ann.toggle,
  };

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

  // --- conteúdo reutilizável dos painéis (DRY: evita duplicar entre docked e floating) ---

  const filesContent = (isFloating?: boolean) => (
    <div className={styles.filesPanel} style={isFloating ? { height: "100%" } : undefined}>
      <PanelHeader
        title="arquivos" icon={<FolderTree size={12} />}
        isFloating={isFloating}
        onFloat={!isFloating ? () => fp.toggleMode("files") : undefined}
        onDock={isFloating ? () => fp.toggleMode("files") : undefined}
      />
      <FileExplorer
        tree={editor.tree}
        activeFile={editor.activeFile}
        onFileSelect={editor.handleFileSelect}
      />
    </div>
  );

  const editorContent = (isFloating?: boolean) => (
    <div className={`${styles.editorInner} ${editor.externalFlash ? styles.externalFlash : ""}`} style={isFloating ? { height: "100%" } : undefined}>
      <PanelHeader
        title={editor.activeFile || "editor"} icon={<Code2 size={12} />}
        isFloating={isFloating}
        onFloat={!isFloating ? () => fp.toggleMode("editor") : undefined}
        onDock={isFloating ? () => fp.toggleMode("editor") : undefined}
      />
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
  );

  const logContent = (isFloating?: boolean) => (
    <div className={editor.logIsError ? styles.logPanelError : styles.logPanel} style={isFloating ? { height: "100%" } : undefined}>
      <PanelHeader
        title="log" icon={<ScrollText size={12} />}
        isFloating={isFloating}
        onFloat={!isFloating ? () => fp.toggleMode("console") : undefined}
        onDock={isFloating ? () => fp.toggleMode("console") : undefined}
        onClose={editor.toggleLog}
      >
        {editor.logIsError && <span style={{ color: "var(--error)", fontSize: 10 }}>erro</span>}
      </PanelHeader>
      <div className={styles.logContent}>
        {editor.log || "sem output"}
      </div>
    </div>
  );

  // --- home view ---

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
        {settingsOpen && <SettingsPanel {...settingsPanelProps} />}
      </div>
    );
  }

  // --- editor view ---

  return (
    <div className={styles.app}>
      <Toolbar
        activeFile={editor.activeFile}
        isCompiling={editor.isCompiling}
        hasUnsavedChanges={editor.hasUnsavedChanges}
        projectName={ws.workspace?.name}
        onCompile={editor.handleCompile}
        onSave={editor.handleSave}
        onRefreshTree={editor.loadTree}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleGit={() => setGitVisible((v) => !v)}
        onToggleAnnotations={ann.toggle}
        onToggleConsole={editor.toggleLog}
        onFloatPanel={(id) => fp.toggleMode(id as PanelId)}
        onNewTerminal={addTerminal}
        onResetLayout={fp.resetLayout}
        gitVisible={gitVisible}
        annotationsVisible={ann.visible}
        consoleVisible={editor.logVisible}
        hasFloatingPanels={fp.hasFloating}
        extraLeft={
          <button className={styles.homeBtn} onClick={ws.goHome} title="voltar à homepage">
            <Home size={14} />
          </button>
        }
      />

      <div className={styles.mainContent}>
        {/* Sidebar de arquivos — docked */}
        {fp.panels.files.mode === "docked" && (
          <div className={styles.sidebar}>
            {filesContent()}
          </div>
        )}

        {/* Editor — docked */}
        {fp.panels.editor.mode === "docked" && (
          <div className={styles.editorPanel}>
            {editorContent()}
          </div>
        )}

        {/* PDF — docked */}
        {fp.panels.pdf.mode === "docked" && (
          <div className={styles.pdfPanel}>
            <PdfViewer pdfUrl={editor.pdfUrl} isCompiling={editor.isCompiling} />
          </div>
        )}

        {/* Git — docked */}
        {gitVisible && fp.panels.git.mode === "docked" && (
          <GitPanel onLog={editor.updateLog} onFloat={() => fp.toggleMode("git")} onClose={() => setGitVisible(false)} />
        )}

        {/* Annotations — docked */}
        {ann.visible && fp.panels.annotations.mode === "docked" && (
          <AnnotationsPanel {...annotationsPanelProps} isFloating={false} />
        )}
      </div>

      {/* Log — docked */}
      {editor.logVisible && fp.panels.console.mode === "docked" && logContent()}

      <div className={styles.statusBar}>
        <span className={statusStyle}>{statusLabel}</span>
        <div className={styles.statusRight}>
          <span className={styles.statusMode}>{prefs.compileMode}</span>
          {ann.user && <span className={styles.statusUser}>{ann.user.name}</span>}
          <span>{editor.activeFile || ""}</span>
        </div>
      </div>

      {/* --- Annotation popups --- */}
      {popupPos && pendingSelection && (
        <AnnotationPopup
          isCreating
          selectedText={pendingSelection.text}
          top={popupPos.top}
          left={Math.min(popupPos.left, window.innerWidth - 300)}
          onCreate={(comment) => {
            handleAnnotationAdd(comment, pendingSelection);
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

      {/* --- Floating panels --- */}
      {fp.panels.files.mode === "floating" && (
        <FloatingWindow {...fp.getProps("files")}>
          {filesContent(true)}
        </FloatingWindow>
      )}
      {fp.panels.editor.mode === "floating" && (
        <FloatingWindow {...fp.getProps("editor")}>
          {editorContent(true)}
        </FloatingWindow>
      )}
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
          <AnnotationsPanel {...annotationsPanelProps} isFloating />
        </FloatingWindow>
      )}
      {editor.logVisible && fp.panels.console.mode === "floating" && (
        <FloatingWindow {...fp.getProps("console")}>
          {logContent(true)}
        </FloatingWindow>
      )}

      {/* --- Terminais flutuantes --- */}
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

      {settingsOpen && <SettingsPanel {...settingsPanelProps} />}
    </div>
  );
}
