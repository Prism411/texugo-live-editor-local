/**
 * Hook para layout de painéis (docked ↔ floating).
 *
 * Todos os painéis do editor podem ser acoplados no layout fixo ou desacoplados
 * como janelas flutuantes arrastáveis/redimensionáveis — incluindo o editor,
 * a árvore de arquivos e o preview PDF.
 *
 * O botão "resetar layout" volta tudo para o estado padrão (docked).
 */
"use client";

import { useState, useCallback } from "react";

export type PanelId = "files" | "editor" | "pdf" | "git" | "annotations" | "console";

interface PanelLayout {
  mode: "docked" | "floating";
  x: number;
  y: number;
  width: number;
  height: number;
}

type PanelsState = Record<PanelId, PanelLayout>;

const DEFAULTS: PanelsState = {
  files:       { mode: "docked", x: 50,  y: 80,  width: 260,  height: 500 },
  editor:      { mode: "docked", x: 100, y: 60,  width: 700,  height: 600 },
  pdf:         { mode: "docked", x: 400, y: 50,  width: 500,  height: 600 },
  git:         { mode: "docked", x: 100, y: 100, width: 320,  height: 400 },
  annotations: { mode: "docked", x: 150, y: 120, width: 300,  height: 400 },
  console:     { mode: "docked", x: 200, y: 300, width: 500,  height: 250 },
};

export function useFloatingPanels() {
  const [panels, setPanels] = useState<PanelsState>(DEFAULTS);

  const toggleMode = useCallback((id: PanelId) => {
    setPanels((prev) => ({
      ...prev,
      [id]: { ...prev[id], mode: prev[id].mode === "docked" ? "floating" : "docked" },
    }));
  }, []);

  const updatePosition = useCallback((id: PanelId, pos: { x: number; y: number }) => {
    setPanels((prev) => ({ ...prev, [id]: { ...prev[id], ...pos } }));
  }, []);

  const updateSize = useCallback((id: PanelId, size: { width: number; height: number }) => {
    setPanels((prev) => ({ ...prev, [id]: { ...prev[id], ...size } }));
  }, []);

  /** Retorna props prontas para o componente FloatingWindow. */
  const getProps = useCallback((id: PanelId) => ({
    id,
    mode: panels[id].mode,
    position: { x: panels[id].x, y: panels[id].y },
    size: { width: panels[id].width, height: panels[id].height },
    onPositionChange: (pos: { x: number; y: number }) => updatePosition(id, pos),
    onSizeChange: (size: { width: number; height: number }) => updateSize(id, size),
  }), [panels, updatePosition, updateSize]);

  /** Reseta todos os painéis para o layout padrão (tudo docked). */
  const resetLayout = useCallback(() => {
    setPanels(DEFAULTS);
  }, []);

  /** Verifica se algum painel está flutuando (para mostrar botão de reset). */
  const hasFloating = Object.values(panels).some((p) => p.mode === "floating");

  return { panels, toggleMode, getProps, resetLayout, hasFloating };
}
