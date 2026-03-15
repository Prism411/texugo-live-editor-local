"use client";

import { useRef, useCallback, type ReactNode } from "react";
import { Maximize2, Minimize2, X, GripHorizontal } from "lucide-react";
import styles from "./FloatingWindow.module.css";

interface FloatingWindowProps {
  id: string;
  title: string;
  mode: "docked" | "floating";
  position: { x: number; y: number };
  size: { width: number; height: number };
  onPositionChange: (pos: { x: number; y: number }) => void;
  onSizeChange: (size: { width: number; height: number }) => void;
  onToggleMode: () => void;
  onClose: () => void;
  children: ReactNode;
}

export default function FloatingWindow({
  title,
  mode,
  position,
  size,
  onPositionChange,
  onSizeChange,
  onToggleMode,
  onClose,
  children,
}: FloatingWindowProps) {
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; w: number; h: number } | null>(null);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, posX: position.x, posY: position.y };
  }, [position]);

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    onPositionChange({
      x: Math.max(0, dragRef.current.posX + dx),
      y: Math.max(0, dragRef.current.posY + dy),
    });
  }, [onPositionChange]);

  const onDragEnd = useCallback(() => { dragRef.current = null; }, []);

  const onResizeStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    resizeRef.current = { startX: e.clientX, startY: e.clientY, w: size.width, h: size.height };
  }, [size]);

  const onResizeMove = useCallback((e: React.PointerEvent) => {
    if (!resizeRef.current) return;
    const dx = e.clientX - resizeRef.current.startX;
    const dy = e.clientY - resizeRef.current.startY;
    onSizeChange({
      width: Math.max(220, resizeRef.current.w + dx),
      height: Math.max(150, resizeRef.current.h + dy),
    });
  }, [onSizeChange]);

  const onResizeEnd = useCallback(() => { resizeRef.current = null; }, []);

  if (mode === "docked") {
    return <>{children}</>;
  }

  return (
    <div
      className={styles.floating}
      style={{ left: position.x, top: position.y, width: size.width, height: size.height }}
    >
      <div
        className={styles.titleBar}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
      >
        <span className={styles.titleText}>{title}</span>
        <button className={styles.titleBtn} onClick={onToggleMode} title="acoplar">
          <Minimize2 size={12} />
        </button>
        <button className={styles.titleBtn} onClick={onClose} title="fechar">
          <X size={12} />
        </button>
      </div>
      <div className={styles.content}>
        {children}
      </div>
      <div
        className={styles.resizeHandle}
        onPointerDown={onResizeStart}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeEnd}
      >
        <GripHorizontal size={10} />
      </div>
    </div>
  );
}
