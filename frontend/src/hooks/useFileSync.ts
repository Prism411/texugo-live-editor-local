/**
 * WebSocket hook para sincronização de arquivos em tempo real.
 *
 * Conecta ao backend via WS e recebe notificações quando arquivos
 * mudam no filesystem (edição externa, git pull, etc).
 *
 * Implementa reconnect com exponential backoff (1s → 30s máx, fator 1.5x)
 * para lidar com desconexões temporárias sem sobrecarregar o servidor.
 *
 * Callbacks são armazenados em refs para evitar reconexão quando mudam
 * (o WebSocket só reconecta se `enabled` mudar).
 */
"use client";

import { useEffect, useRef } from "react";
import { WS_URL } from "@/lib/config";

interface FileSyncOptions {
  enabled: boolean;
  onFileChanged: (path: string, event: string) => void;
  onTreeChanged: () => void;
}

export function useFileSync({ enabled, onFileChanged, onTreeChanged }: FileSyncOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(1000);
  const enabledRef = useRef(enabled);
  const onFileRef = useRef(onFileChanged);
  const onTreeRef = useRef(onTreeChanged);

  enabledRef.current = enabled;
  onFileRef.current = onFileChanged;
  onTreeRef.current = onTreeChanged;

  useEffect(() => {
    if (!enabled) return;

    let destroyed = false;

    function connect() {
      if (destroyed || !enabledRef.current) return;

      try {
        const ws = new WebSocket(`${WS_URL}/ws`);
        wsRef.current = ws;

        ws.onopen = () => { retryRef.current = 1000; };

        ws.onmessage = (e) => {
          try {
            const data = JSON.parse(e.data);
            if (data.type === "file_changed" && data.path) {
              onFileRef.current(data.path, data.event);
            } else if (data.type === "tree_changed") {
              onTreeRef.current();
            }
          } catch (err) {
            if (process.env.NODE_ENV !== "production") {
              console.warn("[useFileSync] malformed WS message:", e.data, err);
            }
          }
        };

        ws.onclose = (ev) => {
          wsRef.current = null;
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
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled]);
}
