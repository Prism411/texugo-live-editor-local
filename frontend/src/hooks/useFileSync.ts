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
          } catch { /* malformed */ }
        };

        ws.onclose = () => {
          wsRef.current = null;
          if (!destroyed && enabledRef.current) {
            const delay = Math.min(retryRef.current, 30000);
            retryRef.current = delay * 1.5;
            setTimeout(connect, delay);
          }
        };

        ws.onerror = () => ws.close();
      } catch { /* connection error */ }
    }

    connect();

    return () => {
      destroyed = true;
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [enabled]);
}
