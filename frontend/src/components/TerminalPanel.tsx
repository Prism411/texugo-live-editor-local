"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Terminal as TermIcon } from "lucide-react";
import { WS_URL } from "@/lib/config";
import PanelHeader from "./PanelHeader";
import styles from "./TerminalPanel.module.css";

interface TerminalPanelProps {
  id: string;
  onFloat?: () => void;
  onClose?: () => void;
  isFloating?: boolean;
}

export default function TerminalPanel({ id, onFloat, onClose, isFloating }: TerminalPanelProps) {
  const [output, setOutput] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ws = new WebSocket(`${WS_URL}/ws/terminal`);

    ws.onopen = () => setConnected(true);

    ws.onmessage = (e) => {
      setOutput((prev) => {
        const next = [...prev, e.data];
        return next.length > 500 ? next.slice(-400) : next;
      });
    };

    ws.onclose = () => setConnected(false);
    ws.onerror = () => ws.close();

    wsRef.current = ws;
    return () => { ws.close(); };
  }, []);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output]);

  const send = useCallback(() => {
    if (!input.trim() || !wsRef.current) return;
    wsRef.current.send(input);
    setInput("");
  }, [input]);

  return (
    <div className={styles.panel}>
      <PanelHeader
        title={`terminal ${id}`}
        icon={<TermIcon size={12} />}
        onFloat={onFloat}
        onClose={onClose}
        isFloating={isFloating}
      >
        <span className={connected ? styles.connected : styles.disconnected}>
          {connected ? "●" : "○"}
        </span>
      </PanelHeader>

      <div className={styles.output} ref={outputRef}>
        {output.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </div>

      <div className={styles.inputRow}>
        <span className={styles.prompt}>$</span>
        <input
          className={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          placeholder="comando..."
          disabled={!connected}
          autoFocus
        />
      </div>
    </div>
  );
}
