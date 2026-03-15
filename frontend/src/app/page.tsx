"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import FileExplorer from "@/components/FileExplorer";
import Toolbar from "@/components/Toolbar";
import PdfViewer from "@/components/PdfViewer";
import {
  fetchFileTree,
  readFile,
  saveFile,
  compileFile,
  getPdfUrl,
  type FileNode,
} from "@/lib/api";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });

export default function Home() {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [log, setLog] = useState("");
  const [logIsError, setLogIsError] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "compiled" | "error">("idle");

  const hasUnsavedChanges = content !== savedContent;

  const loadTree = useCallback(async () => {
    try {
      const data = await fetchFileTree();
      setTree(data);
    } catch {
      setLog("erro ao carregar árvore de arquivos");
      setLogIsError(true);
    }
  }, []);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  const handleFileSelect = useCallback(async (path: string) => {
    try {
      const { content: fileContent } = await readFile(path);
      setActiveFile(path);
      setContent(fileContent);
      setSavedContent(fileContent);
      setLog("");
      setLogIsError(false);
    } catch {
      setLog(`erro ao abrir: ${path}`);
      setLogIsError(true);
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!activeFile || !hasUnsavedChanges) return;
    try {
      await saveFile(activeFile, content);
      setSavedContent(content);
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setLog("erro ao salvar arquivo");
      setLogIsError(true);
    }
  }, [activeFile, content, hasUnsavedChanges]);

  const handleCompile = useCallback(async () => {
    if (!activeFile || !activeFile.endsWith(".tex")) return;

    // salvar antes de compilar
    if (hasUnsavedChanges) {
      await saveFile(activeFile, content);
      setSavedContent(content);
    }

    setIsCompiling(true);
    setStatus("idle");
    setLog("compilando...");
    setLogIsError(false);

    try {
      const result = await compileFile(activeFile);
      if (result.success && result.pdf_path) {
        setPdfUrl(getPdfUrl(result.pdf_path));
        setStatus("compiled");
        setLog(result.output || "compilação concluída com sucesso");
        setLogIsError(false);
      } else {
        setStatus("error");
        setLog(result.errors || result.output || "erro na compilação");
        setLogIsError(true);
      }
    } catch {
      setStatus("error");
      setLog("erro de conexão com o servidor");
      setLogIsError(true);
    } finally {
      setIsCompiling(false);
    }
  }, [activeFile, content, hasUnsavedChanges]);

  const statusText = () => {
    switch (status) {
      case "saved":
        return "salvo";
      case "compiled":
        return "compilado";
      case "error":
        return "erro";
      default:
        return hasUnsavedChanges ? "não salvo" : "pronto";
    }
  };

  const statusClass = () => {
    switch (status) {
      case "saved":
      case "compiled":
        return "status-success";
      case "error":
        return "status-error";
      default:
        return isCompiling ? "status-compiling" : "";
    }
  };

  return (
    <div className="app">
      <Toolbar
        activeFile={activeFile}
        isCompiling={isCompiling}
        hasUnsavedChanges={hasUnsavedChanges}
        pdfUrl={pdfUrl}
        onCompile={handleCompile}
        onSave={handleSave}
        onRefreshTree={loadTree}
      />

      <div className="main-content">
        <FileExplorer tree={tree} activeFile={activeFile} onFileSelect={handleFileSelect} />

        <div className="editor-panel">
          {activeFile ? (
            <Editor content={content} onChange={setContent} onSave={handleSave} />
          ) : (
            <div className="pdf-placeholder">
              <span>selecione um arquivo para editar</span>
            </div>
          )}
        </div>

        <div className="pdf-panel">
          <div className="pdf-header">
            <span>preview</span>
            {isCompiling && <span className="status-compiling">compilando...</span>}
          </div>
          <div className="pdf-viewer">
            <PdfViewer pdfUrl={pdfUrl} />
          </div>
        </div>
      </div>

      {log && <div className={`log-panel${logIsError ? " has-error" : ""}`}>{log}</div>}

      <div className="status-bar">
        <span className={statusClass()}>{statusText()}</span>
        <span>{activeFile || ""}</span>
      </div>
    </div>
  );
}
