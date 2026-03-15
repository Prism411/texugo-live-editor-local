"use client";

import { useState, useCallback } from "react";

export type PanelId = "git" | "annotations" | "console" | "pdf";

interface PanelLayout {
  mode: "docked" | "floating";
  x: number;
  y: number;
  width: number;
  height: number;
}

type PanelsState = Record<PanelId, PanelLayout>;

const DEFAULTS: PanelsState = {
  git: { mode: "docked", x: 100, y: 100, width: 320, height: 400 },
  annotations: { mode: "docked", x: 150, y: 120, width: 300, height: 400 },
  console: { mode: "docked", x: 200, y: 300, width: 500, height: 250 },
  pdf: { mode: "docked", x: 400, y: 50, width: 500, height: 600 },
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

  const getProps = useCallback((id: PanelId) => ({
    id,
    mode: panels[id].mode,
    position: { x: panels[id].x, y: panels[id].y },
    size: { width: panels[id].width, height: panels[id].height },
    onPositionChange: (pos: { x: number; y: number }) => updatePosition(id, pos),
    onSizeChange: (size: { width: number; height: number }) => updateSize(id, size),
    onToggleMode: () => toggleMode(id),
  }), [panels, toggleMode, updatePosition, updateSize]);

  return { panels, toggleMode, getProps };
}
