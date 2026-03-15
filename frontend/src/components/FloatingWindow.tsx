"use client";

import { useRef, useCallback, type ReactNode } from "react";
import { GripHorizontal } from "lucide-react";
import styles from "./FloatingWindow.module.css";

interface FloatingWindowProps {
  id: string;
  mode: "docked" | "floating";
  position: { x: number; y: number };
  size: { width: number; height: number };
  onPositionChange: (pos: { x: number; y: number }) => void;
  onSizeChange: (size: { width: number; height: number }) => void;
  children: ReactNode;
}

export default function FloatingWindow({
  mode,
  position,
  size,
  onPositionChange,
  onSizeChange,
  children,
}: FloatingWindowProps) {
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; w: number; h: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    // só arrastar se clicar no header (data-drag-handle)
    const target = e.target as HTMLElement;
    if (!target.closest("[data-drag-handle]")) return;
    e.preventDefault();
    target.closest("[data-drag-handle]")!.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, posX: position.x, posY: position.y };
  }, [position]);

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    onPositionChange({
      x: Math.max(0, dragRef.current.posX + (e.clientX - dragRef.current.startX)),
      y: Math.max(0, dragRef.current.posY + (e.clientY - dragRef.current.startY)),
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
    onSizeChange({
      width: Math.max(220, resizeRef.current.w + (e.clientX - resizeRef.current.startX)),
      height: Math.max(150, resizeRef.current.h + (e.clientY - resizeRef.current.startY)),
    });
  }, [onSizeChange]);

  const onResizeEnd = useCallback(() => { resizeRef.current = null; }, []);

  if (mode === "docked") {
    return <>{children}</>;
  }

  return (
    <div
      ref={containerRef}
      className={styles.floating}
      style={{ left: position.x, top: position.y, width: size.width, height: size.height }}
      onPointerDown={onDragStart}
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
    >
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
