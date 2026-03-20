/**
 * Hook central do editor — gerencia estado de arquivo, compilação e sincronização.
 *
 * Responsabilidades:
 * - Árvore de arquivos (load, refresh)
 * - Arquivo ativo (open, read, save)
 * - Compilação LaTeX (manual, on-save, auto com debounce)
 * - Detecção de mudanças externas (via WebSocket do useFileSync)
 * - Log de compilação
 *
 * Modos de compilação:
 * - "manual": só compila quando o usuário clica ou pressiona Ctrl+Enter
 * - "on-save": compila automaticamente após cada save (Ctrl+S)
 * - "auto": compila após o usuário parar de digitar (debounce configurável)
 */
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  fetchFileTree,
  readFile,
  saveFile,
  compileFile,
  getPdfUrl,
  VersionConflictError,
} from "@/lib/api";
import type { FileNode, EditorStatus, Preferences } from "@/types";

interface EditorState {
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
  /** Caminho do arquivo que mudou externamente enquanto há edits não salvos */
  externalChange: string | null;
  /** Flash visual indicando que o arquivo foi atualizado do disco */
  externalFlash: boolean;
  /** Modo colaborativo ativo (Y.Doc é source of truth) */
  collabMode: boolean;
}

interface EditorActions {
  setContent: (content: string) => void;
  loadTree: () => Promise<void>;
  handleFileSelect: (path: string) => Promise<void>;
  handleSave: () => Promise<void>;
  handleCompile: () => Promise<void>;
  handleExternalChange: (path: string, event: string, inlineContent?: string, inlineVersion?: number) => void;
  reloadFromDisk: () => Promise<void>;
  dismissExternalChange: () => void;
  toggleLog: () => void;
  updateLog: (msg: string, isError: boolean) => void;
  setCollabMode: (mode: boolean) => void;
  resetForNewProject: () => void;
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
  const [collabMode, setCollabMode] = useState(false);

  const hasUnsavedChanges = content !== savedContent;
  /** Guard para evitar compilações simultâneas (botão spam, on-save + auto) */
  const compilingRef = useRef(false);
  /** Rastreia file+content da última compilação para evitar recompilação desnecessária */
  const lastCompiledRef = useRef<{ file: string; content: string } | null>(null);
  /** Versão do arquivo no backend — usada para detecção de conflito em saves */
  const fileVersionRef = useRef<number | undefined>(undefined);
  /** Ref estável de hasUnsavedChanges para uso em closures (focus, poll) sem stale state */
  const hasUnsavedRef = useRef(hasUnsavedChanges);
  hasUnsavedRef.current = hasUnsavedChanges;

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

  /** Salva (se necessário) e compila o arquivo via Tectonic. Pula se nada mudou. */
  const doCompile = useCallback(async (file: string, currentContent: string, unsaved: boolean, force = false) => {
    if (!file.endsWith(".tex") || compilingRef.current) return;

    // Bloquear save/compile se há conflito externo não resolvido
    if (externalChange) return;

    // Evita recompilação desnecessária quando nada mudou
    const last = lastCompiledRef.current;
    if (!force && !unsaved && last && last.file === file && last.content === currentContent) {
      return;
    }

    compilingRef.current = true;
    try {
      if (unsaved) {
        try {
          const result = await saveFile(file, currentContent, fileVersionRef.current);
          fileVersionRef.current = result.version;
          setSavedContent(currentContent);
        } catch (err) {
          if (err instanceof VersionConflictError) {
            setExternalChange(file);
            updateLog("conflito: arquivo foi modificado externamente — recarregue ou mantenha sua versão", true);
            return;
          }
          updateLog("erro ao salvar arquivo antes de compilar", true);
          return;
        }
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
          lastCompiledRef.current = { file, content: currentContent };
        } else {
          setStatus("error");
          updateLog(result.errors || result.output || "erro na compilação", true);
        }
      } catch {
        setStatus("error");
        updateLog("erro de conexão com o servidor", true);
      } finally {
        setIsCompiling(false);
      }
    } finally {
      compilingRef.current = false;
    }
  }, [externalChange, updateLog]);

  const handleFileSelect = useCallback(async (path: string) => {
    // PDFs abrem direto no viewer sem carregar no editor de texto
    if (path.endsWith(".pdf")) {
      setPdfUrl(getPdfUrl(path));
      setActiveFile(null);
      setContent("");
      setSavedContent("");
      fileVersionRef.current = undefined;
      return;
    }

    try {
      const { content: fileContent, version } = await readFile(path);
      setActiveFile(path);
      setContent(fileContent);
      setSavedContent(fileContent);
      fileVersionRef.current = version;
      setExternalChange(null);
      updateLog("", false);

      if (settings.compileOnOpen && path.endsWith(".tex")) {
        doCompile(path, fileContent, false);
      }
    } catch {
      updateLog(`erro ao abrir: ${path}`, true);
    }
  }, [updateLog, settings.compileOnOpen, doCompile]);

  const handleCompile = useCallback(async () => {
    if (!activeFile) return;
    await doCompile(activeFile, content, hasUnsavedChanges, true);
  }, [activeFile, content, hasUnsavedChanges, doCompile]);

  const handleSave = useCallback(async () => {
    if (!activeFile || !hasUnsavedChanges) return;
    // Bloquear save se há conflito externo não resolvido
    if (externalChange) return;
    try {
      const result = await saveFile(activeFile, content, fileVersionRef.current);
      fileVersionRef.current = result.version;
      setSavedContent(content);
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);

      if (settings.compileMode === "on-save" && activeFile.endsWith(".tex")) {
        doCompile(activeFile, content, false);
      }
    } catch (err) {
      if (err instanceof VersionConflictError) {
        setExternalChange(activeFile);
        updateLog("conflito: arquivo foi modificado externamente — recarregue ou mantenha sua versão", true);
        return;
      }
      updateLog("erro ao salvar arquivo", true);
    }
  }, [activeFile, content, hasUnsavedChanges, externalChange, settings.compileMode, doCompile, updateLog]);

  // Modo "auto": debounce após o usuário parar de digitar.
  // O timer é cancelado e recriado a cada keystroke (via mudança de `content`).
  useEffect(() => {
    if (settings.compileMode !== "auto" || !activeFile?.endsWith(".tex") || !hasUnsavedChanges) return;

    const timer = setTimeout(() => {
      doCompile(activeFile, content, true);
    }, settings.autoCompileDelay);

    return () => clearTimeout(timer);
  }, [content, settings.compileMode, settings.autoCompileDelay, activeFile, hasUnsavedChanges, doCompile]);

  /** Verifica se a versão no disco divergiu da versão conhecida.
   * Usado como fallback por focus handler e poll periódico.
   * Usa hasUnsavedRef (ref) em vez de hasUnsavedChanges (state) para evitar
   * stale closure: se o usuário digitou algo após a última criação do callback,
   * a versão por state teria o valor antigo e poderia sobrescrever edits. */
  const checkDiskVersion = useCallback(() => {
    if (!activeFile) return;
    readFile(activeFile).then(({ content: diskContent, version: diskVersion }) => {
      if (diskVersion !== fileVersionRef.current) {
        fileVersionRef.current = diskVersion;
        if (hasUnsavedRef.current) {
          // Tem edits locais não salvos — mostrar banner de conflito
          setExternalChange(activeFile);
        } else {
          // Sem edits locais — atualizar silenciosamente
          setContent(diskContent);
          setSavedContent(diskContent);
          setExternalFlash(true);
          setTimeout(() => setExternalFlash(false), 1500);
        }
      }
    }).catch(() => {});
  }, [activeFile]);

  // Re-read do disco quando a aba/janela recupera foco.
  useEffect(() => {
    if (!activeFile) return;
    window.addEventListener("focus", checkDiskVersion);
    return () => window.removeEventListener("focus", checkDiskVersion);
  }, [activeFile, checkDiskVersion]);

  // Poll periódico de versão (30s) — última linha de defesa caso WS + focus falhem.
  useEffect(() => {
    if (!activeFile) return;
    const interval = setInterval(checkDiskVersion, 30000);
    return () => clearInterval(interval);
  }, [activeFile, checkDiskVersion]);

  /**
   * Callback para quando o WebSocket notifica mudança externa no arquivo ativo.
   * - Se não há edits pendentes: recarrega silenciosamente (inline content ou HTTP).
   * - Se há edits pendentes: mostra banner perguntando o que fazer.
   * - `inlineContent` vem direto do WS para arquivos <500KB (evita HTTP round-trip).
   * - `inlineVersion` é a nova versão do document_store (atualizada pelo watcher).
   */
  const handleExternalChange = useCallback((path: string, event: string, inlineContent?: string, inlineVersion?: number) => {
    if (path !== activeFile) return;
    // Em collab mode, external changes vão via Y.Doc no backend — ignorar aqui
    if (collabMode && event !== "deleted") return;
    if (event === "deleted") {
      updateLog(`arquivo ${path} foi excluído externamente`, true);
      return;
    }
    if (hasUnsavedChanges) {
      // CRITICAL: atualizar a versão conhecida para a nova versão do disco.
      // Isso garante que qualquer save posterior será rejeitado com 409
      // se o usuário não resolver o conflito primeiro.
      if (inlineVersion !== undefined) {
        fileVersionRef.current = inlineVersion;
      }
      setExternalChange(path);
    } else if (inlineContent !== undefined) {
      // Conteúdo veio inline do WS — sem HTTP round-trip
      setContent(inlineContent);
      setSavedContent(inlineContent);
      if (inlineVersion !== undefined) {
        fileVersionRef.current = inlineVersion;
      }
      setExternalFlash(true);
      setTimeout(() => setExternalFlash(false), 1500);
    } else {
      readFile(path).then(({ content: newContent, version: newVersion }) => {
        setContent(newContent);
        setSavedContent(newContent);
        fileVersionRef.current = newVersion;
        setExternalFlash(true);
        setTimeout(() => setExternalFlash(false), 1500);
      }).catch(() => {});
    }
  }, [activeFile, hasUnsavedChanges, collabMode, updateLog]);

  const reloadFromDisk = useCallback(async () => {
    if (!activeFile) return;
    try {
      const { content: newContent, version: newVersion } = await readFile(activeFile);
      setContent(newContent);
      setSavedContent(newContent);
      fileVersionRef.current = newVersion;
      setExternalChange(null);
      updateLog(`${activeFile} recarregado do disco`, false);
    } catch {
      updateLog("erro ao recarregar arquivo", true);
    }
  }, [activeFile, updateLog]);

  /** "Manter local": descarta a versão do disco e força save do conteúdo local.
   * Remove base_version para ignorar conflito e sobrescrever deliberadamente. */
  const dismissExternalChange = useCallback(async () => {
    setExternalChange(null);
    if (activeFile && hasUnsavedChanges) {
      try {
        // Save SEM base_version — force overwrite intencional
        const result = await saveFile(activeFile, content);
        fileVersionRef.current = result.version;
        setSavedContent(content);
        setStatus("saved");
        setTimeout(() => setStatus("idle"), 2000);
      } catch {
        updateLog("erro ao salvar versão local", true);
      }
    }
  }, [activeFile, content, hasUnsavedChanges, updateLog]);

  /** Reseta todo o estado do editor para troca de projeto. */
  const resetForNewProject = useCallback(() => {
    setActiveFile(null);
    setContent("");
    setSavedContent("");
    setPdfUrl(null);
    setLog("");
    setLogIsError(false);
    setLogVisible(false);
    setStatus("idle");
    setExternalChange(null);
    setExternalFlash(false);
    setCollabMode(false);
    lastCompiledRef.current = null;
    fileVersionRef.current = undefined;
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
    collabMode,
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
    setCollabMode,
    resetForNewProject,
  };
}
