/**
 * Hook de preferências do usuário.
 *
 * A fonte única de verdade para os defaults é o backend (GET /api/preferences/defaults).
 * O INITIAL_THEME aqui é apenas o mínimo para renderizar sem flash branco
 * enquanto o backend responde — não é uma duplicação dos defaults.
 *
 * Fluxo de carga:
 * 1. Renderiza com INITIAL_THEME (Catppuccin Mocha base colors)
 * 2. Busca defaults + prefs do backend em paralelo
 * 3. Merge: defaults ← prefs do usuário
 * 4. Aplica tema CSS
 */
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { fetchPreferences, fetchPreferenceDefaults, updatePreferences as apiUpdatePreferences } from "@/lib/api";
import type { Preferences, SyntaxColors, EditorTheme } from "@/types";

/** Tema mínimo para renderização inicial (evita flash branco antes do backend responder). */
const INITIAL_THEME: EditorTheme = {
  background: "#1e1e2e",
  foreground: "#cdd6f4",
  accent: "#89b4fa",
  sidebar: "#181825",
  border: "#45475a",
};

/** Defaults mínimos para o editor funcionar antes do backend responder. */
export const DEFAULTS: Preferences = {
  defaultWorkspace: "",
  userName: "",
  syntaxColors: { command: "#cba6f7", bold: "#fab387", italic: "#f5c2e7", heading: "#f38ba8", comment: "#6c7086", math: "#94e2d5", bracket: "#9399b2", environment: "#f9e2af", string: "#a6e3a1", number: "#fab387" },
  editorTheme: INITIAL_THEME,
  compileMode: "on-save",
  compileOnOpen: true,
  autoCompileDelay: 2000,
  fontSize: 14,
  fontFamily: "JetBrains Mono",
  annotationColor: "#f9e2af",
  showAnnotationOnHover: true,
  showCollabCursors: true,
  showNotifications: true,
};

function applyTheme(t: EditorTheme) {
  const root = document.documentElement;
  root.style.setProperty("--bg-primary", t.background);
  root.style.setProperty("--text-primary", t.foreground);
  root.style.setProperty("--accent", t.accent);
  root.style.setProperty("--bg-secondary", t.sidebar);
  root.style.setProperty("--border", t.border);
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [loaded, setLoaded] = useState(false);
  const defaultsRef = useRef<Preferences | null>(null);

  useEffect(() => {
    // Buscar defaults (SSOT do backend) e prefs do usuário em paralelo
    Promise.all([fetchPreferenceDefaults(), fetchPreferences()])
      .then(([defaults, userPrefs]) => {
        defaultsRef.current = defaults;
        setPrefs({ ...defaults, ...userPrefs });
        setLoaded(true);
      })
      .catch(() => {
        // Se defaults falhar, tenta só as prefs do usuário
        fetchPreferences()
          .then((data) => {
            setPrefs(data);
            setLoaded(true);
          })
          .catch(() => setLoaded(true));
      });
  }, []);

  // Aplica tema assim que prefs carregam (ou usa INITIAL_THEME antes)
  useEffect(() => {
    applyTheme(prefs?.editorTheme ?? INITIAL_THEME);
  }, [loaded, prefs?.editorTheme]);

  // Enquanto não carregou, retorna defaults mínimos para o editor funcionar
  const current: Preferences = prefs ?? DEFAULTS;

  const updatePref = useCallback(async <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPrefs((prev) => prev ? { ...prev, [key]: value } : prev);
    await apiUpdatePreferences({ [key]: value });
  }, []);

  const updateSyntaxColor = useCallback(async (token: keyof SyntaxColors, color: string) => {
    setPrefs((prev) => {
      if (!prev) return prev;
      const next = { ...prev, syntaxColors: { ...prev.syntaxColors, [token]: color } };
      apiUpdatePreferences({ syntaxColors: next.syntaxColors });
      return next;
    });
  }, []);

  const updateThemeColor = useCallback(async (token: keyof EditorTheme, color: string) => {
    setPrefs((prev) => {
      if (!prev) return prev;
      const next = { ...prev, editorTheme: { ...prev.editorTheme, [token]: color } };
      apiUpdatePreferences({ editorTheme: next.editorTheme });
      applyTheme(next.editorTheme);
      return next;
    });
  }, []);

  const resetDefaults = useCallback(async () => {
    const defaults = defaultsRef.current;
    if (!defaults) return;
    setPrefs(defaults);
    await apiUpdatePreferences(defaults);
    applyTheme(defaults.editorTheme);
  }, []);

  return { prefs: current, loaded, updatePref, updateSyntaxColor, updateThemeColor, resetDefaults };
}
