"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  setWorkspace as apiSetWorkspace,
  browseDirectories,
  fetchRecentProjects,
  removeRecentProject,
} from "@/lib/api";
import { API_URL } from "@/lib/config";
import type { WorkspaceInfo, BrowseResult, RecentProject } from "@/types";

export type AppView = "home" | "editor";

export function useWorkspace() {
  const [view, setView] = useState<AppView>("home");
  const [workspace, setWorkspaceState] = useState<WorkspaceInfo | null>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [browseResult, setBrowseResult] = useState<BrowseResult | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const pendingTemplateRef = useRef<string | null>(null);
  const [createdFromTemplate, setCreatedFromTemplate] = useState(false);

  const loadRecent = useCallback(async () => {
    try {
      const projects = await fetchRecentProjects();
      setRecentProjects(projects);
    } catch { /* silently fail */ }
  }, []);

  useEffect(() => { loadRecent(); }, [loadRecent]);

  const openProject = useCallback(async (path: string) => {
    const info = await apiSetWorkspace(path);
    setWorkspaceState(info);
    setView("editor");
    setIsBrowsing(false);
    setBrowseResult(null);

    const templateId = pendingTemplateRef.current;
    if (templateId) {
      try {
        const res = await fetch(`${API_URL}/api/templates/${templateId}/deploy`, { method: "POST" });
        if (res.ok) setCreatedFromTemplate(true);
      } catch {
        /* silently fail */
      }
      pendingTemplateRef.current = null;
    } else {
      setCreatedFromTemplate(false);
    }

    loadRecent();
  }, [loadRecent]);

  const goHome = useCallback(() => {
    setView("home");
    setWorkspaceState(null);
    pendingTemplateRef.current = null;
    setCreatedFromTemplate(false);
    loadRecent();
  }, [loadRecent]);

  const startBrowse = useCallback(async (path?: string) => {
    setIsBrowsing(true);
    try {
      const result = await browseDirectories(path);
      setBrowseResult(result);
    } catch { /* silently fail */ }
  }, []);

  const startBrowseForTemplate = useCallback(async (templateId: string) => {
    pendingTemplateRef.current = templateId;
    startBrowse();
  }, [startBrowse]);

  const closeBrowse = useCallback(() => {
    setIsBrowsing(false);
    setBrowseResult(null);
    pendingTemplateRef.current = null;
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
    openProject,
    goHome,
    startBrowse,
    startBrowseForTemplate,
    closeBrowse,
    removeRecent,
  };
}
