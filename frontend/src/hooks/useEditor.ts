"use client";

import { useState, useEffect, useCallback } from "react";
import {
  fetchFileTree,
  readFile,
  saveFile,
  compileFile,
  getPdfUrl,
} from "@/lib/api";
import type { FileNode, EditorStatus } from "@/types";

export interface EditorState {
  tree: FileNode[];
  activeFile: string | null;
  content: string;
  pdfUrl: string | null;
  isCompiling: boolean;
  log: string;
  logIsError: boolean;
  hasUnsavedChanges: boolean;
  status: EditorStatus;
}

export interface EditorActions {
  setContent: (content: string) => void;
  loadTree: () => Promise<void>;
  handleFileSelect: (path: string) => Promise<void>;
  handleSave: () => Promise<void>;
  handleCompile: () => Promise<void>;
}

export function useEditor(): EditorState & EditorActions {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [log, setLog] = useState("");
  const [logIsError, setLogIsError] = useState(false);
  const [status, setStatus] = useState<EditorStatus>("idle");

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

  return {
    tree,
    activeFile,
    content,
    pdfUrl,
    isCompiling,
    log,
    logIsError,
    hasUnsavedChanges,
    status,
    setContent,
    loadTree,
    handleFileSelect,
    handleSave,
    handleCompile,
  };
}
