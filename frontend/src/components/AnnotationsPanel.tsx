"use client";

import { useState } from "react";
import { MessageSquare, Check, Trash2, Send } from "lucide-react";
import type { Annotation } from "@/types";
import styles from "./AnnotationsPanel.module.css";

interface AnnotationsPanelProps {
  annotations: Annotation[];
  currentFile: string | null;
  onAdd: (text: string, line?: number) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export default function AnnotationsPanel({
  annotations,
  currentFile,
  onAdd,
  onResolve,
  onDelete,
}: AnnotationsPanelProps) {
  const [newText, setNewText] = useState("");

  const fileAnnotations = currentFile
    ? annotations.filter((a) => a.file === currentFile)
    : annotations;

  const pending = fileAnnotations.filter((a) => !a.resolved);
  const resolved = fileAnnotations.filter((a) => a.resolved);

  const handleSubmit = () => {
    if (!newText.trim()) return;
    onAdd(newText.trim());
    setNewText("");
  };

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <MessageSquare size={14} />
        <span>anotações</span>
        <span className={styles.count}>{pending.length}</span>
      </div>

      <div className={styles.list}>
        {pending.map((a) => (
          <div key={a.id} className={styles.annotation}>
            <div className={styles.annotationHeader}>
              <span className={styles.author}>{a.author.name}</span>
              <span className={styles.time}>{timeAgo(a.created)}</span>
            </div>
            {a.line && <span className={styles.line}>linha {a.line}</span>}
            <p className={styles.text}>{a.text}</p>
            <div className={styles.actions}>
              <button onClick={() => onResolve(a.id)} title="marcar como resolvido">
                <Check size={12} />
              </button>
              <button onClick={() => onDelete(a.id)} title="excluir">
                <Trash2 size={12} />
              </button>
            </div>
          </div>
        ))}

        {resolved.length > 0 && (
          <details className={styles.resolvedSection}>
            <summary className={styles.resolvedSummary}>
              {resolved.length} resolvida{resolved.length > 1 ? "s" : ""}
            </summary>
            {resolved.map((a) => (
              <div key={a.id} className={`${styles.annotation} ${styles.resolved}`}>
                <div className={styles.annotationHeader}>
                  <span className={styles.author}>{a.author.name}</span>
                  <span className={styles.time}>{timeAgo(a.created)}</span>
                </div>
                <p className={styles.text}>{a.text}</p>
                <div className={styles.actions}>
                  <button onClick={() => onDelete(a.id)} title="excluir">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </details>
        )}

        {fileAnnotations.length === 0 && (
          <div className={styles.empty}>sem anotações neste arquivo</div>
        )}
      </div>

      {currentFile && (
        <div className={styles.inputArea}>
          <input
            className={styles.input}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="adicionar anotação..."
          />
          <button className={styles.sendBtn} onClick={handleSubmit} disabled={!newText.trim()}>
            <Send size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
