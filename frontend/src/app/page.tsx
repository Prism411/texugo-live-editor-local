"use client";

import dynamic from "next/dynamic";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import { useEditor } from "@/hooks/useEditor";
import styles from "./page.module.css";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });

export default function Home() {
  const editor = useEditor();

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

      {editor.log && (
        <div className={editor.logIsError ? styles.logPanelError : styles.logPanel}>
          {editor.log}
        </div>
      )}

      <div className={styles.statusBar}>
        <span className={styles[editor.statusClass()] || ""}>{editor.statusText()}</span>
        <span>{editor.activeFile || ""}</span>
      </div>
    </div>
  );
}
