"use client";

import { useState, useEffect, useCallback } from "react";
import {
  setWorkspace as apiSetWorkspace,
  browseDirectories,
  fetchRecentProjects,
  removeRecentProject,
  fetchTemplate,
  saveFile,
} from "@/lib/api";
import type { WorkspaceInfo, BrowseResult, RecentProject } from "@/types";

export type AppView = "home" | "editor";

export function useWorkspace() {
  const [view, setView] = useState<AppView>("home");
  const [workspace, setWorkspaceState] = useState<WorkspaceInfo | null>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [browseResult, setBrowseResult] = useState<BrowseResult | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);

  const loadRecent = useCallback(async () => {
    try {
      const projects = await fetchRecentProjects();
      setRecentProjects(projects);
    } catch {
      /* silently fail */
    }
  }, []);

  useEffect(() => {
    loadRecent();
  }, [loadRecent]);

  const openProject = useCallback(async (path: string) => {
    const info = await apiSetWorkspace(path);
    setWorkspaceState(info);
    setView("editor");
    setIsBrowsing(false);
    setBrowseResult(null);

    // se tinha template pendente, criar main.tex
    if (pendingTemplateId) {
      try {
        const tpl = await fetchTemplate(pendingTemplateId);
        await saveFile("main.tex", tpl.content);
      } catch {
        /* silently fail */
      }
      setPendingTemplateId(null);
    }

    loadRecent();
  }, [loadRecent, pendingTemplateId]);

  const goHome = useCallback(() => {
    setView("home");
    setWorkspaceState(null);
    setPendingTemplateId(null);
    loadRecent();
  }, [loadRecent]);

  const startBrowse = useCallback(async (path?: string) => {
    setIsBrowsing(true);
    try {
      const result = await browseDirectories(path);
      setBrowseResult(result);
    } catch {
      /* silently fail */
    }
  }, []);

  const startBrowseForTemplate = useCallback(async (templateId: string) => {
    setPendingTemplateId(templateId);
    startBrowse();
  }, [startBrowse]);

  const closeBrowse = useCallback(() => {
    setIsBrowsing(false);
    setBrowseResult(null);
    setPendingTemplateId(null);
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
    pendingTemplateId,
    openProject,
    goHome,
    startBrowse,
    startBrowseForTemplate,
    closeBrowse,
    removeRecent,
  };
}
