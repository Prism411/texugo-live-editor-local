/**
 * Hook de navegação entre projetos (tela home ↔ editor).
 *
 * Gerencia:
 * - Troca de workspace (altera o diretório ativo no backend)
 * - Lista de projetos recentes
 * - Browser de diretórios (para abrir ou criar projetos)
 * - Deploy de templates (fluxo: escolhe template → escolhe pasta → deploy)
 *
 * O fluxo de template usa uma ref (pendingTemplateRef) para lembrar
 * qual template o usuário escolheu enquanto navega pelo browser de pastas.
 * Ao abrir o projeto, o template é deployado automaticamente.
 */
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  setWorkspace as apiSetWorkspace,
  browseDirectories,
  fetchRecentProjects,
  removeRecentProject,
  deployTemplate,
} from "@/lib/api";
import type { WorkspaceInfo, BrowseResult, RecentProject } from "@/types";

export type AppView = "home" | "editor";

export function useWorkspace() {
  const [view, setView] = useState<AppView>("home");
  const [workspace, setWorkspaceState] = useState<WorkspaceInfo | null>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [browseResult, setBrowseResult] = useState<BrowseResult | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  /** Template pendente para deploy após o usuário escolher a pasta */
  const pendingTemplateRef = useRef<string | null>(null);
  const [hasPendingTemplate, setHasPendingTemplate] = useState(false);
  const [createdFromTemplate, setCreatedFromTemplate] = useState(false);

  const loadRecent = useCallback(async () => {
    try {
      const projects = await fetchRecentProjects();
      setRecentProjects(projects);
    } catch { /* lista vazia se falhar */ }
  }, []);

  useEffect(() => { loadRecent(); }, [loadRecent]);

  const openProject = useCallback(async (path: string) => {
    const info = await apiSetWorkspace(path);
    setWorkspaceState(info);
    setView("editor");
    setIsBrowsing(false);
    setBrowseResult(null);

    // Se há template pendente, deploya na pasta escolhida
    const templateId = pendingTemplateRef.current;
    if (templateId) {
      try {
        await deployTemplate(templateId);
        setCreatedFromTemplate(true);
      } catch {
        /* deploy falhou — projeto aberto sem template */
      }
      pendingTemplateRef.current = null;
      setHasPendingTemplate(false);
    } else {
      setCreatedFromTemplate(false);
    }

    loadRecent();
  }, [loadRecent]);

  const goHome = useCallback(() => {
    setView("home");
    setWorkspaceState(null);
    pendingTemplateRef.current = null;
    setHasPendingTemplate(false);
    setCreatedFromTemplate(false);
    loadRecent();
  }, [loadRecent]);

  const startBrowse = useCallback(async (path?: string) => {
    setIsBrowsing(true);
    try {
      const result = await browseDirectories(path);
      setBrowseResult(result);
    } catch { /* mantém browsing aberto sem resultado */ }
  }, []);

  /** Inicia browse com template pendente — ao abrir a pasta, o template é deployado. */
  const startBrowseForTemplate = useCallback(async (templateId: string) => {
    pendingTemplateRef.current = templateId;
    setHasPendingTemplate(true);
    startBrowse();
  }, [startBrowse]);

  const closeBrowse = useCallback(() => {
    setIsBrowsing(false);
    setBrowseResult(null);
    pendingTemplateRef.current = null;
    setHasPendingTemplate(false);
  }, []);

  const removeRecent = useCallback(async (path: string) => {
    await removeRecentProject(path);
    loadRecent();
  }, [loadRecent]);

  return {
    view,
    workspace,
    recentProjects,
    browseResult,
    isBrowsing,
    createdFromTemplate,
    hasPendingTemplate,
    openProject,
    goHome,
    startBrowse,
    startBrowseForTemplate,
    closeBrowse,
    removeRecent,
  };
}
