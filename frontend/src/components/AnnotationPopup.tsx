"use client";

import { useState } from "react";
import { Check, Trash2, Send, X } from "lucide-react";
import type { Annotation } from "@/types";
import styles from "./AnnotationPopup.module.css";

interface AnnotationPopupProps {
  // modo view: mostrar anotação existente
  annotation?: Annotation;
  // modo create: criar nova anotação
  isCreating?: boolean;
  selectedText?: string;
  // posição
  top: number;
  left: number;
  // ações
  onResolve?: (id: string) => void;
  onDelete?: (id: string) => void;
  onCreate?: (comment: string) => void;
  onClose: () => void;
}

export default function AnnotationPopup({
  annotation,
  isCreating,
  selectedText,
  top,
  left,
  onResolve,
  onDelete,
  onCreate,
  onClose,
}: AnnotationPopupProps) {
  const [comment, setComment] = useState("");

  const handleCreate = () => {
    if (!comment.trim()) return;
    onCreate?.(comment.trim());
    setComment("");
    onClose();
  };

  return (
    <div className={styles.popup} style={{ top, left }} onMouseDown={(e) => e.stopPropagation()}>
      {isCreating ? (
        <>
          <div className={styles.header}>
            <span className={styles.label}>nova anotação</span>
            <button className={styles.closeBtn} onClick={onClose}><X size={12} /></button>
          </div>
          {selectedText && (
            <p className={styles.quote}>"{selectedText.slice(0, 80)}{selectedText.length > 80 ? "..." : ""}"</p>
          )}
          <div className={styles.inputRow}>
            <input
              autoFocus
              className={styles.input}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); if (e.key === "Escape") onClose(); }}
              placeholder="seu comentário..."
            />
            <button className={styles.sendBtn} onClick={handleCreate} disabled={!comment.trim()}>
              <Send size={12} />
            </button>
          </div>
        </>
      ) : annotation ? (
        <>
          <div className={styles.header}>
            <span className={styles.author}>{annotation.author.name}</span>
            <button className={styles.closeBtn} onClick={onClose}><X size={12} /></button>
          </div>
          {annotation.selected_text && (
            <p className={styles.quote}>"{annotation.selected_text.slice(0, 80)}{annotation.selected_text.length > 80 ? "..." : ""}"</p>
          )}
          <p className={styles.text}>{annotation.text}</p>
          <div className={styles.actions}>
            {!annotation.resolved && onResolve && (
              <button className={styles.actionBtn} onClick={() => { onResolve(annotation.id); onClose(); }}>
                <Check size={12} /> resolver
              </button>
            )}
            {onDelete && (
              <button className={`${styles.actionBtn} ${styles.deleteAction}`} onClick={() => { onDelete(annotation.id); onClose(); }}>
                <Trash2 size={12} /> excluir
              </button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
