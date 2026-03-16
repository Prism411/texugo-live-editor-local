/**
 * Hook de colaboração em tempo real via Yjs CRDT.
 *
 * Usa y-websocket para sync binário com o backend (pycrdt),
 * e y-codemirror.next para binding com CodeMirror 6.
 *
 * Retorna:
 * - `collabEnabled`: se o servidor tem collab habilitado
 * - `collabExtensions`: CodeMirror extensions (yCollab + yUndoManagerKeymap)
 * - `collabUsers`: lista de usuários conectados com cursor info
 * - `collabStatus`: status da conexão collab
 * - `saveCollab`: flush Y.Doc para disco via HTTP
 * - `getUserCursorPos`: retorna posição do cursor de um usuário (para "go to user")
 */
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import { yCollab, yUndoManagerKeymap } from "y-codemirror.next";
import { keymap } from "@codemirror/view";
import { WS_URL, API_URL } from "@/lib/config";
import type { Extension } from "@codemirror/state";

export type CollabStatus = "connected" | "connecting" | "disconnected" | "disabled";

export interface CollabUser {
  id: number;
  name: string;
  color: string;
  colorLight: string;
}

// Cores para usuários colaboradores (Catppuccin palette)
const USER_COLORS = [
  { color: "#89b4fa", colorLight: "#89b4fa33" },
  { color: "#a6e3a1", colorLight: "#a6e3a133" },
  { color: "#f9e2af", colorLight: "#f9e2af33" },
  { color: "#fab387", colorLight: "#fab38733" },
  { color: "#f38ba8", colorLight: "#f38ba833" },
  { color: "#cba6f7", colorLight: "#cba6f733" },
  { color: "#94e2d5", colorLight: "#94e2d533" },
  { color: "#74c7ec", colorLight: "#74c7ec33" },
];

/** Deterministic color from username — mesma cor a cada sessão */
function colorForName(name: string | null): typeof USER_COLORS[0] {
  if (!name) return USER_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}

export function useCollaboration(activeFile: string | null, userName: string | null) {
  const [collabEnabled, setCollabEnabled] = useState(false);
  const [collabStatus, setCollabStatus] = useState<CollabStatus>("disabled");
  const [collabUsers, setCollabUsers] = useState<CollabUser[]>([]);
  const [hostIp, setHostIp] = useState<string | null>(null);
  const [extensions, setExtensions] = useState<Extension[] | null>(null);

  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<WebsocketProvider | null>(null);
  const undoManagerRef = useRef<Y.UndoManager | null>(null);
  const localColor = colorForName(userName);

  // Verificar se collab está habilitado no servidor
  useEffect(() => {
    fetch(`${API_URL}/api/collab/info`)
      .then((res) => {
        if (res.ok) return res.json();
        throw new Error("not enabled");
      })
      .then((info) => {
        setCollabEnabled(info.enabled);
        setHostIp(info.host_ip);
      })
      .catch(() => {
        setCollabEnabled(false);
        setCollabStatus("disabled");
      });
  }, []);

  // Conectar ao WS de collab quando tem arquivo ativo
  useEffect(() => {
    if (!collabEnabled || !activeFile) {
      setCollabStatus(collabEnabled ? "disconnected" : "disabled");
      setExtensions(null);
      return;
    }

    // Criar Y.Doc e conectar
    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    const ytext = ydoc.getText("content");
    const undoManager = new Y.UndoManager(ytext);
    undoManagerRef.current = undoManager;

    // Conectar via y-websocket (protocolo binário padrão)
    // WS endpoint: /api/collab/ws/{roomName}
    // y-websocket conecta em: serverUrl + '/' + roomName
    const wsUrl = `${WS_URL}/api/collab/ws`;
    const provider = new WebsocketProvider(wsUrl, activeFile, ydoc, {
      connect: true,
    });
    providerRef.current = provider;

    // Set user awareness (cor determinística por username)
    const userColor = colorForName(userName);
    provider.awareness.setLocalStateField("user", {
      name: userName || "anônimo",
      color: userColor.color,
      colorLight: userColor.colorLight,
    });

    // Track connection status
    const updateStatus = () => {
      if (provider.wsconnected) {
        setCollabStatus("connected");
      } else if (provider.wsconnecting) {
        setCollabStatus("connecting");
      } else {
        setCollabStatus("disconnected");
      }
    };
    provider.on("status", updateStatus);
    updateStatus();

    // Track awareness (other users)
    const updateUsers = () => {
      const states = provider.awareness.getStates();
      const users: CollabUser[] = [];
      states.forEach((state, clientId) => {
        if (clientId !== ydoc.clientID && state.user) {
          users.push({
            id: clientId,
            name: state.user.name,
            color: state.user.color,
            colorLight: state.user.colorLight,
          });
        }
      });
      setCollabUsers(users);
    };
    provider.awareness.on("change", updateUsers);
    updateUsers();

    // Criar CodeMirror extensions
    const collabExts: Extension[] = [
      yCollab(ytext, provider.awareness, { undoManager }),
      keymap.of(yUndoManagerKeymap),
    ];
    setExtensions(collabExts);

    // Auto-save a cada 30s (proteção contra crash do browser)
    const autoSaveInterval = setInterval(() => {
      if (provider.wsconnected) {
        fetch(`${API_URL}/api/collab/save/${activeFile}`, { method: "POST" }).catch(() => {});
      }
    }, 30000);

    return () => {
      clearInterval(autoSaveInterval);
      provider.awareness.off("change", updateUsers);
      provider.off("status", updateStatus);
      provider.disconnect();
      provider.destroy();
      undoManager.destroy();
      ydoc.destroy();
      ydocRef.current = null;
      providerRef.current = null;
      undoManagerRef.current = null;
      setExtensions(null);
      setCollabUsers([]);
    };
  }, [collabEnabled, activeFile, userName]);

  // Save: flush Y.Doc para disco via HTTP
  const saveCollab = useCallback(async () => {
    if (!activeFile || !collabEnabled) return;
    try {
      await fetch(`${API_URL}/api/collab/save/${activeFile}`, { method: "POST" });
    } catch {
      const ydoc = ydocRef.current;
      if (ydoc) {
        const content = ydoc.getText("content").toString();
        await fetch(`${API_URL}/api/files/write/${activeFile}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        });
      }
    }
  }, [activeFile, collabEnabled]);

  /**
   * Retorna a posição absoluta do cursor de um usuário remoto.
   * Lê o awareness state e converte RelativePosition → offset.
   * Mesmo método usado internamente pelo y-codemirror.next (y-remote-selections.js:189).
   */
  const getUserCursorPos = useCallback((clientId: number): number | null => {
    const provider = providerRef.current;
    const ydoc = ydocRef.current;
    if (!provider || !ydoc) return null;

    const state = provider.awareness.getStates().get(clientId);
    if (!state?.cursor?.anchor) return null;

    try {
      const absPos = Y.createAbsolutePositionFromRelativePosition(state.cursor.anchor, ydoc);
      return absPos?.index ?? null;
    } catch {
      return null;
    }
  }, []);

  return {
    collabEnabled,
    collabStatus,
    collabUsers,
    collabExtensions: extensions,
    hostIp,
    localColor: localColor.color,
    saveCollab,
    getUserCursorPos,
  };
}
