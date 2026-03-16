/**
 * Sistema de notificações toast — cards informativos com auto-dismiss.
 *
 * Tipos: info, success, warning, error
 * Cada toast tem barra de progresso, botão fechar, e auto-dismiss configurável.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, Info, CheckCircle, AlertTriangle, XCircle } from "lucide-react";
import styles from "./Toast.module.css";

export type ToastType = "info" | "success" | "warning" | "error";

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  detail?: string;
  duration: number; // ms, 0 = manual dismiss only
}

const ICONS: Record<ToastType, typeof Info> = {
  info: Info,
  success: CheckCircle,
  warning: AlertTriangle,
  error: XCircle,
};

const DEFAULT_DURATION: Record<ToastType, number> = {
  info: 4000,
  success: 3000,
  warning: 6000,
  error: 8000,
};

function ToastCard({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: string) => void }) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const remainRef = useRef(toast.duration);
  const startRef = useRef(Date.now());

  useEffect(() => {
    if (toast.duration <= 0 || paused) return;
    startRef.current = Date.now();
    const timer = setTimeout(() => {
      setExiting(true);
      setTimeout(() => onDismiss(toast.id), 250);
    }, remainRef.current);
    return () => {
      remainRef.current -= Date.now() - startRef.current;
      clearTimeout(timer);
    };
  }, [toast.id, toast.duration, paused, onDismiss]);

  const Icon = ICONS[toast.type];

  return (
    <div
      className={`${styles.toast} ${styles[toast.type]} ${exiting ? styles.exit : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <Icon size={14} className={styles.icon} />
      <div className={styles.body}>
        <span className={styles.title}>{toast.title}</span>
        {toast.detail && <span className={styles.detail}>{toast.detail}</span>}
      </div>
      <button className={styles.close} onClick={() => onDismiss(toast.id)} aria-label="fechar">
        <X size={12} />
      </button>
      {toast.duration > 0 && (
        <div
          className={styles.progress}
          style={{
            animationDuration: `${toast.duration}ms`,
            animationPlayState: paused ? "paused" : "running",
          }}
        />
      )}
    </div>
  );
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
  onDismissAll?: () => void;
}

export function ToastContainer({ toasts, onDismiss, onDismissAll }: ToastContainerProps) {
  if (toasts.length === 0) return null;
  return (
    <div className={styles.container}>
      {toasts.length > 2 && onDismissAll && (
        <button className={styles.dismissAll} onClick={onDismissAll}>
          limpar todas ({toasts.length})
        </button>
      )}
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

/** Hook para gerenciar toasts. Respeita `enabled` para toggle global. */
export function useToasts(enabled = true) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const idRef = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const addToast = useCallback((type: ToastType, title: string, detail?: string, duration?: number) => {
    if (!enabledRef.current) return "";
    const id = `t${++idRef.current}`;
    const dur = duration ?? DEFAULT_DURATION[type];
    setToasts((prev) => [...prev.slice(-4), { id, type, title, detail, duration: dur }]);
    return id;
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissAll = useCallback(() => {
    setToasts([]);
  }, []);

  return { toasts, addToast, dismiss, dismissAll };
}
