"use client";

import { useState, useEffect, useCallback } from "react";
import { fetchPreferences, updatePreferences as apiUpdatePreferences } from "@/lib/api";
import type { Preferences, SyntaxColors, EditorTheme } from "@/types";

const DEFAULTS: Preferences = {
  defaultWorkspace: "",
  userName: "",
  syntaxColors: {
    command: "#cba6f7",
    bold: "#fab387",
    italic: "#f5c2e7",
    heading: "#f38ba8",
    comment: "#6c7086",
    math: "#94e2d5",
    bracket: "#9399b2",
    environment: "#f9e2af",
    string: "#a6e3a1",
    number: "#fab387",
  },
  editorTheme: {
    background: "#1e1e2e",
    foreground: "#cdd6f4",
    accent: "#89b4fa",
    sidebar: "#181825",
    border: "#45475a",
  },
  compileMode: "on-save",
  compileOnOpen: true,
  autoCompileDelay: 2000,
  fontSize: 14,
  annotationColor: "#f9e2af",
  showAnnotationOnHover: true,
};

export function usePreferences() {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetchPreferences()
      .then((data) => {
        setPrefs({ ...DEFAULTS, ...data });
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  const updatePref = useCallback(async <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    await apiUpdatePreferences({ [key]: value });
  }, []);

  const updateSyntaxColor = useCallback(async (token: keyof SyntaxColors, color: string) => {
    setPrefs((prev) => {
      const next = { ...prev, syntaxColors: { ...prev.syntaxColors, [token]: color } };
      apiUpdatePreferences({ syntaxColors: next.syntaxColors });
      return next;
    });
  }, []);

  const updateThemeColor = useCallback(async (token: keyof EditorTheme, color: string) => {
    setPrefs((prev) => {
      const next = { ...prev, editorTheme: { ...prev.editorTheme, [token]: color } };
      apiUpdatePreferences({ editorTheme: next.editorTheme });
      // aplicar css custom properties em tempo real
      document.documentElement.style.setProperty(`--bg-primary`, next.editorTheme.background);
      document.documentElement.style.setProperty(`--text-primary`, next.editorTheme.foreground);
      document.documentElement.style.setProperty(`--accent`, next.editorTheme.accent);
      document.documentElement.style.setProperty(`--bg-secondary`, next.editorTheme.sidebar);
      document.documentElement.style.setProperty(`--border`, next.editorTheme.border);
      return next;
    });
  }, []);

  // aplicar tema ao carregar
  useEffect(() => {
    if (!loaded) return;
    const t = prefs.editorTheme;
    document.documentElement.style.setProperty(`--bg-primary`, t.background);
    document.documentElement.style.setProperty(`--text-primary`, t.foreground);
    document.documentElement.style.setProperty(`--accent`, t.accent);
    document.documentElement.style.setProperty(`--bg-secondary`, t.sidebar);
    document.documentElement.style.setProperty(`--border`, t.border);
  }, [loaded, prefs.editorTheme]);

  const resetDefaults = useCallback(async () => {
    setPrefs(DEFAULTS);
    await apiUpdatePreferences(DEFAULTS);
    // reaplicar tema
    const t = DEFAULTS.editorTheme;
    document.documentElement.style.setProperty("--bg-primary", t.background);
    document.documentElement.style.setProperty("--text-primary", t.foreground);
    document.documentElement.style.setProperty("--accent", t.accent);
    document.documentElement.style.setProperty("--bg-secondary", t.sidebar);
    document.documentElement.style.setProperty("--border", t.border);
  }, []);

  return { prefs, loaded, updatePref, updateSyntaxColor, updateThemeColor, resetDefaults };
}
