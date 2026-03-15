"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchFileTree,
  readFile,
  saveFile,
  compileFile,
  getPdfUrl,
} from "@/lib/api";
import type { FileNode, EditorStatus, Preferences } from "@/types";

export interface EditorState {
  tree: FileNode[];
  activeFile: string | null;
  content: string;
  pdfUrl: string | null;
  isCompiling: boolean;
  log: string;
  logIsError: boolean;
  logVisible: boolean;
  hasUnsavedChanges: boolean;
  status: EditorStatus;
  externalChange: string | null;
  externalFlash: boolean;
}

export interface EditorActions {
  setContent: (content: string) => void;
  loadTree: () => Promise<void>;
  handleFileSelect: (path: string) => Promise<void>;
  handleSave: () => Promise<void>;
  handleCompile: () => Promise<void>;
  handleExternalChange: (path: string, event: string) => void;
  reloadFromDisk: () => Promise<void>;
  dismissExternalChange: () => void;
  toggleLog: () => void;
  updateLog: (msg: string, isError: boolean) => void;
}

export function useEditor(settings: Pick<Preferences, "compileMode" | "autoCompileDelay" | "fontSize" | "compileOnOpen">): EditorState & EditorActions {
  const [tree, setTree] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [log, setLog] = useState("");
  const [logIsError, setLogIsError] = useState(false);
  const [logVisible, setLogVisible] = useState(false);
  const [status, setStatus] = useState<EditorStatus>("idle");
  const [externalChange, setExternalChange] = useState<string | null>(null);
  const [externalFlash, setExternalFlash] = useState(false);

  const hasUnsavedChanges = content !== savedContent;
  const compilingRef = useRef(false);

  const updateLog = useCallback((message: string, isError: boolean) => {
    setLog(message);
    setLogIsError(isError);
    if (message) setLogVisible(true);
  }, []);

  const toggleLog = useCallback(() => {
    setLogVisible((prev) => !prev);
  }, []);

  const loadTree = useCallback(async () => {
    try {
      const data = await fetchFileTree();
      setTree(data);
    } catch {
      updateLog("erro ao carregar árvore de arquivos", true);
    }
  }, [updateLog]);

  useEffect(() => {
    loadTree();
  }, [loadTree]);

  const doCompile = useCallback(async (file: string, currentContent: string, unsaved: boolean) => {
    if (!file.endsWith(".tex") || compilingRef.current) return;

    compilingRef.current = true;
    if (unsaved) {
      await saveFile(file, currentContent);
      setSavedContent(currentContent);
    }

    setIsCompiling(true);
    setStatus("idle");
    updateLog("compilando...", false);

    try {
      const result = await compileFile(file);
      if (result.success && result.pdf_path) {
        setPdfUrl(getPdfUrl(result.pdf_path));
        setStatus("compiled");
        updateLog(result.output || "compilação concluída com sucesso", false);
      } else {
        setStatus("error");
        updateLog(result.errors || result.output || "erro na compilação", true);
      }
    } catch {
      setStatus("error");
      updateLog("erro de conexão com o servidor", true);
    } finally {
      setIsCompiling(false);
      compilingRef.current = false;
    }
  }, [updateLog]);

  const handleFileSelect = useCallback(async (path: string) => {
    // clicar em .pdf → exibir direto no viewer sem abrir no editor
    if (path.endsWith(".pdf")) {
      setPdfUrl(getPdfUrl(path));
      setActiveFile(null);
      setContent("");
      setSavedContent("");
      return;
    }

    try {
      const { content: fileContent } = await readFile(path);
      setActiveFile(path);
      setContent(fileContent);
      setSavedContent(fileContent);
      updateLog("", false);

      // pre-compilar ao abrir .tex se a setting estiver ativada
      if (settings.compileOnOpen && path.endsWith(".tex")) {
        doCompile(path, fileContent, false);
      }
    } catch {
      updateLog(`erro ao abrir: ${path}`, true);
    }
  }, [updateLog, settings.compileOnOpen, doCompile]);

  const handleCompile = useCallback(async () => {
    if (!activeFile) return;
    await doCompile(activeFile, content, hasUnsavedChanges);
  }, [activeFile, content, hasUnsavedChanges, doCompile]);

  const handleSave = useCallback(async () => {
    if (!activeFile || !hasUnsavedChanges) return;
    try {
      await saveFile(activeFile, content);
      setSavedContent(content);
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);

      if (settings.compileMode === "on-save" && activeFile.endsWith(".tex")) {
        doCompile(activeFile, content, false);
      }
    } catch {
      updateLog("erro ao salvar arquivo", true);
    }
  }, [activeFile, content, hasUnsavedChanges, settings.compileMode, doCompile, updateLog]);

  // auto-compile: debounce após parar de digitar
  useEffect(() => {
    if (settings.compileMode !== "auto" || !activeFile?.endsWith(".tex") || !hasUnsavedChanges) return;

    const timer = setTimeout(() => {
      doCompile(activeFile, content, true);
    }, settings.autoCompileDelay);

    return () => clearTimeout(timer);
  }, [content, settings.compileMode, settings.autoCompileDelay, activeFile, hasUnsavedChanges, doCompile]);

  const handleExternalChange = useCallback((path: string, event: string) => {
    if (path !== activeFile) return;
    if (event === "deleted") {
      updateLog(`arquivo ${path} foi excluído externamente`, true);
      return;
    }
    if (hasUnsavedChanges) {
      setExternalChange(path);
    } else {
      readFile(path).then(({ content: newContent }) => {
        setContent(newContent);
        setSavedContent(newContent);
        setExternalFlash(true);
        setTimeout(() => setExternalFlash(false), 1500);
      }).catch(() => {});
    }
  }, [activeFile, hasUnsavedChanges, updateLog]);

  const reloadFromDisk = useCallback(async () => {
    if (!activeFile) return;
    try {
      const { content: newContent } = await readFile(activeFile);
      setContent(newContent);
      setSavedContent(newContent);
      setExternalChange(null);
      updateLog(`${activeFile} recarregado do disco`, false);
    } catch {
      updateLog("erro ao recarregar arquivo", true);
    }
  }, [activeFile, updateLog]);

  const dismissExternalChange = useCallback(() => {
    setExternalChange(null);
  }, []);

  return {
    tree,
    activeFile,
    content,
    pdfUrl,
    isCompiling,
    log,
    logIsError,
    logVisible,
    hasUnsavedChanges,
    status,
    externalChange,
    externalFlash,
    setContent,
    loadTree,
    handleFileSelect,
    handleSave,
    handleCompile,
    handleExternalChange,
    reloadFromDisk,
    dismissExternalChange,
    toggleLog,
    updateLog,
  };
}
