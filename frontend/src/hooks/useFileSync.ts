"use client";

import { useEffect, useRef, useCallback } from "react";
import { WS_URL } from "@/lib/config";

interface FileSyncOptions {
  enabled: boolean;
  onFileChanged: (path: string, event: string) => void;
  onTreeChanged: () => void;
}

export function useFileSync({ enabled, onFileChanged, onTreeChanged }: FileSyncOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(1000);
  const onFileRef = useRef(onFileChanged);
  const onTreeRef = useRef(onTreeChanged);

  onFileRef.current = onFileChanged;
  onTreeRef.current = onTreeChanged;

  const connect = useCallback(() => {
    if (!enabled) return;

    try {
      const ws = new WebSocket(`${WS_URL}/ws`);

      ws.onopen = () => {
        retryRef.current = 1000;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === "file_changed" && data.path) {
            onFileRef.current(data.path, data.event);
          } else if (data.type === "tree_changed") {
            onTreeRef.current();
          }
        } catch { /* ignore malformed messages */ }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (enabled) {
          const delay = Math.min(retryRef.current, 30000);
          retryRef.current = delay * 1.5;
          setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      wsRef.current = ws;
    } catch { /* ignore connection errors */ }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      connect();
    }
    return () => {
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled, connect]);
}
