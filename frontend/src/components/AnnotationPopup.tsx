"use client";

import { useState } from "react";
import { Check, Trash2, Send, X, MessageSquare } from "lucide-react";
import type { Annotation } from "@/types";
import styles from "./AnnotationPopup.module.css";

interface AnnotationPopupProps {
  annotation?: Annotation;
  replies?: Annotation[];
  isCreating?: boolean;
  selectedText?: string;
  top: number;
  left: number;
  onResolve?: (id: string) => void;
  onDelete?: (id: string) => void;
  onCreate?: (comment: string) => void;
  onReply?: (parentId: string, comment: string) => void;
  onClose: () => void;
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

export default function AnnotationPopup({
  annotation,
  replies = [],
  isCreating,
  selectedText,
  top,
  left,
  onResolve,
  onDelete,
  onCreate,
  onReply,
  onClose,
}: AnnotationPopupProps) {
  const [comment, setComment] = useState("");
  const [showReply, setShowReply] = useState(false);
  const [replyText, setReplyText] = useState("");

  const handleCreate = () => {
    if (!comment.trim()) return;
    onCreate?.(comment.trim());
    setComment("");
    onClose();
  };

  const handleReply = () => {
    if (!replyText.trim() || !annotation) return;
    onReply?.(annotation.id, replyText.trim());
    setReplyText("");
    setShowReply(false);
  };

  // clampar posição para não sair da tela
  const clampedLeft = Math.min(left, (typeof window !== "undefined" ? window.innerWidth : 800) - 310);
  const clampedTop = Math.min(top, (typeof window !== "undefined" ? window.innerHeight : 600) - 200);

  return (
    <div
      className={styles.popup}
      style={{ top: clampedTop, left: clampedLeft }}
      onMouseDown={(e) => e.stopPropagation()}
      onMouseLeave={() => { if (!isCreating && !showReply) onClose(); }}
    >
      {isCreating ? (
        <>
          <div className={styles.header}>
            <span className={styles.label}>nova anotação</span>
            <button className={styles.closeBtn} onClick={onClose}><X size={12} /></button>
          </div>
          {selectedText && (
            <p className={styles.quote}>"{selectedText.slice(0, 100)}{selectedText.length > 100 ? "..." : ""}"</p>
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
            <span className={styles.time} title={new Date(annotation.created).toLocaleString("pt-BR")}>{timeAgo(annotation.created)}</span>
            <button className={styles.closeBtn} onClick={onClose}><X size={12} /></button>
          </div>

          {annotation.selected_text && (
            <p className={styles.quote}>"{annotation.selected_text.slice(0, 80)}"</p>
          )}

          <p className={styles.text}>{annotation.text}</p>

          {/* respostas */}
          {replies.length > 0 && (
            <div className={styles.replies}>
              {replies.map((r) => (
                <div key={r.id} className={styles.reply}>
                  <div className={styles.replyHeader}>
                    <span className={styles.replyAuthor}>{r.author.name}</span>
                    <span className={styles.time}>{timeAgo(r.created)}</span>
                  </div>
                  <p className={styles.replyText}>{r.text}</p>
                </div>
              ))}
            </div>
          )}

          <div className={styles.actions}>
            <button className={styles.actionBtn} onClick={() => setShowReply(!showReply)}>
              <MessageSquare size={12} /> responder
            </button>
            {!annotation.resolved && onResolve && (
              <button className={styles.actionBtn} onClick={() => { onResolve(annotation.id); onClose(); }}>
                <Check size={12} /> resolver
              </button>
            )}
            {annotation.resolved && (
              <span className={styles.resolvedBadge}>resolvida</span>
            )}
            {onDelete && (
              <button className={`${styles.actionBtn} ${styles.deleteAction}`} onClick={() => { onDelete(annotation.id); onClose(); }}>
                <Trash2 size={12} />
              </button>
            )}
          </div>

          {showReply && (
            <div className={styles.inputRow}>
              <input
                autoFocus
                className={styles.input}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleReply(); if (e.key === "Escape") setShowReply(false); }}
                placeholder="responder..."
              />
              <button className={styles.sendBtn} onClick={handleReply} disabled={!replyText.trim()}>
                <Send size={12} />
              </button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
