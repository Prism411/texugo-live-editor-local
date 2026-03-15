"use client";

import { useState, useEffect } from "react";
import { MessageSquare, Check, Trash2, Send, X } from "lucide-react";
import type { Annotation } from "@/types";
import type { TextSelection } from "./Editor";
import styles from "./AnnotationsPanel.module.css";

interface AnnotationsPanelProps {
  annotations: Annotation[];
  currentFile: string | null;
  pendingSelection: TextSelection | null;
  onAdd: (text: string, selection: TextSelection | null) => void;
  onResolve: (id: string) => void;
  onDelete: (id: string) => void;
  onClearSelection: () => void;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export default function AnnotationsPanel({
  annotations,
  currentFile,
  pendingSelection,
  onAdd,
  onResolve,
  onDelete,
  onClearSelection,
}: AnnotationsPanelProps) {
  const [commentText, setCommentText] = useState("");

  // focar no input quando chega seleção
  useEffect(() => {
    if (pendingSelection) setCommentText("");
  }, [pendingSelection]);

  const fileAnnotations = currentFile
    ? annotations.filter((a) => a.file === currentFile)
    : annotations;

  const pending = fileAnnotations.filter((a) => !a.resolved);
  const resolved = fileAnnotations.filter((a) => a.resolved);

  const handleSubmit = () => {
    if (!commentText.trim() || !pendingSelection) return;
    onAdd(commentText.trim(), pendingSelection);
    setCommentText("");
    onClearSelection();
  };

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <MessageSquare size={14} />
        <span>anotações</span>
        {pending.length > 0 && <span className={styles.count}>{pending.length}</span>}
      </div>

      {/* formulário de nova anotação via seleção */}
      {pendingSelection && (
        <div className={styles.newAnnotation}>
          <div className={styles.newHeader}>
            <span>nova anotação</span>
            <button className={styles.closeNew} onClick={onClearSelection}><X size={12} /></button>
          </div>
          <div className={styles.selectedText}>
            <span className={styles.selectedLabel}>
              linha{pendingSelection.lineFrom !== pendingSelection.lineTo
                ? `s ${pendingSelection.lineFrom}-${pendingSelection.lineTo}`
                : ` ${pendingSelection.lineFrom}`}
            </span>
            <p className={styles.selectedContent}>"{pendingSelection.text.slice(0, 120)}{pendingSelection.text.length > 120 ? "..." : ""}"</p>
          </div>
          <div className={styles.inputArea}>
            <input
              autoFocus
              className={styles.input}
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder="seu comentário..."
            />
            <button className={styles.sendBtn} onClick={handleSubmit} disabled={!commentText.trim()}>
              <Send size={14} />
            </button>
          </div>
        </div>
      )}

      <div className={styles.list}>
        {pending.map((a) => (
          <div key={a.id} className={styles.annotation}>
            <div className={styles.annotationHeader}>
              <span className={styles.author}>{a.author.name}</span>
              <span className={styles.time}>{timeAgo(a.created)}</span>
            </div>
            {a.line && (
              <span className={styles.line}>
                linha{a.line_end && a.line_end !== a.line ? `s ${a.line}-${a.line_end}` : ` ${a.line}`}
              </span>
            )}
            {a.selected_text && (
              <p className={styles.selectedQuote}>"{a.selected_text.slice(0, 100)}{a.selected_text.length > 100 ? "..." : ""}"</p>
            )}
            <p className={styles.text}>{a.text}</p>
            <div className={styles.actions}>
              <button onClick={() => onResolve(a.id)} title="resolver"><Check size={12} /></button>
              <button onClick={() => onDelete(a.id)} title="excluir"><Trash2 size={12} /></button>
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
                  <button onClick={() => onDelete(a.id)} title="excluir"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </details>
        )}

        {fileAnnotations.length === 0 && !pendingSelection && (
          <div className={styles.empty}>
            selecione um texto e pressione <strong>Ctrl+M</strong> ou botão direito para anotar
          </div>
        )}
      </div>
    </div>
  );
}
