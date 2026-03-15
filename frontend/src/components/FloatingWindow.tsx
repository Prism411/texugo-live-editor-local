"use client";

import { useRef, useEffect, type ReactNode } from "react";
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
  const containerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);
  const resizeState = useRef<{ startX: number; startY: number; w: number; h: number } | null>(null);
  const posRef = useRef(position);
  const sizeRef = useRef(size);
  posRef.current = position;
  sizeRef.current = size;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mode === "docked") return;

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;

      // resize handle
      if (target.closest("[data-resize-handle]")) {
        e.preventDefault();
        resizeState.current = { startX: e.clientX, startY: e.clientY, w: sizeRef.current.width, h: sizeRef.current.height };
        return;
      }

      // drag handle — mas não se clicar em botão/input
      if (target.closest("[data-drag-handle]") && !target.closest("button, input, a, select")) {
        e.preventDefault();
        dragState.current = { startX: e.clientX, startY: e.clientY, posX: posRef.current.x, posY: posRef.current.y };
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (dragState.current) {
        onPositionChange({
          x: Math.max(0, dragState.current.posX + (e.clientX - dragState.current.startX)),
          y: Math.max(0, dragState.current.posY + (e.clientY - dragState.current.startY)),
        });
      }
      if (resizeState.current) {
        onSizeChange({
          width: Math.max(220, resizeState.current.w + (e.clientX - resizeState.current.startX)),
          height: Math.max(150, resizeState.current.h + (e.clientY - resizeState.current.startY)),
        });
      }
    };

    const onMouseUp = () => {
      dragState.current = null;
      resizeState.current = null;
    };

    el.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);

    return () => {
      el.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };
  }, [mode, onPositionChange, onSizeChange]);

  if (mode === "docked") {
    return <>{children}</>;
  }

  return (
    <div
      ref={containerRef}
      className={styles.floating}
      style={{ left: position.x, top: position.y, width: size.width, height: size.height }}
    >
      <div className={styles.content}>
        {children}
      </div>
      <div className={styles.resizeHandle} data-resize-handle>
        <GripHorizontal size={10} />
      </div>
    </div>
  );
}
