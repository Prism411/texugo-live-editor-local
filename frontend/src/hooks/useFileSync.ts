/**
 * WebSocket hook para sincronização de arquivos em tempo real.
 *
 * Conecta ao backend via WS e recebe notificações quando arquivos
 * mudam no filesystem (edição externa, git pull, etc).
 *
 * Implementa reconnect com exponential backoff (1s → 30s máx, fator 1.5x)
 * para lidar com desconexões temporárias sem sobrecarregar o servidor.
 *
 * Envia ping a cada 15s para manter a conexão viva e detectar quedas.
 * Expõe `connectionState` para indicador visual no status bar.
 *
 * O campo `content` é recebido inline no message (arquivos <500KB),
 * evitando HTTP round-trip para recarregar o conteúdo.
 */
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { WS_URL } from "@/lib/config";

type ConnectionState = "connected" | "connecting" | "disconnected";

interface FileSyncOptions {
  enabled: boolean;
  onFileChanged: (path: string, event: string, content?: string, version?: number) => void;
  onTreeChanged: () => void;
  onAnnotationChanged?: () => void;
}

export function useFileSync({ enabled, onFileChanged, onTreeChanged, onAnnotationChanged }: FileSyncOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(1000);
  const enabledRef = useRef(enabled);
  const onFileRef = useRef(onFileChanged);
  const onTreeRef = useRef(onTreeChanged);
  const onAnnotationRef = useRef(onAnnotationChanged);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");

  enabledRef.current = enabled;
  onFileRef.current = onFileChanged;
  onTreeRef.current = onTreeChanged;
  onAnnotationRef.current = onAnnotationChanged;

  const sendMessage = useCallback((msg: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let destroyed = false;

    function connect() {
      if (destroyed || !enabledRef.current) return;

      setConnectionState("connecting");

      try {
        const ws = new WebSocket(`${WS_URL}/ws`);
        wsRef.current = ws;

        ws.onopen = () => {
          retryRef.current = 1000;
          setConnectionState("connected");

          // Ping a cada 15s para manter conexão viva
          if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = setInterval(() => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping" }));
            }
          }, 15000);
        };

        ws.onmessage = (e) => {
          try {
            const data = JSON.parse(e.data);
            if (data.type === "file_changed" && data.path) {
              onFileRef.current(data.path, data.event, data.content, data.version);
            } else if (data.type === "tree_changed") {
              onTreeRef.current();
            } else if (data.type === "annotation_changed") {
              onAnnotationRef.current?.();
            }
            // pong é silenciosamente ignorado
          } catch (err) {
            if (process.env.NODE_ENV !== "production") {
              console.warn("[useFileSync] malformed WS message:", e.data, err);
            }
          }
        };

        ws.onclose = (ev) => {
          wsRef.current = null;
          setConnectionState("disconnected");
          if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
            pingIntervalRef.current = null;
          }
          if (process.env.NODE_ENV !== "production") {
            console.debug(`[useFileSync] closed (code=${ev.code}), reconnecting...`);
          }
          if (!destroyed && enabledRef.current) {
            const delay = Math.min(retryRef.current, 30000);
            retryRef.current = delay * 1.5;
            setTimeout(connect, delay);
          }
        };

        ws.onerror = () => ws.close();
      } catch (err) {
        if (process.env.NODE_ENV !== "production") {
          console.warn("[useFileSync] connection error:", err);
        }
      }
    }

    connect();

    return () => {
      destroyed = true;
      if (pingIntervalRef.current) {
        clearInterval(pingIntervalRef.current);
        pingIntervalRef.current = null;
      }
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled]);

  return { connectionState, sendMessage };
}
