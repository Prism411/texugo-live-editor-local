"use client";

import type { ReactNode } from "react";
import { Maximize2, X } from "lucide-react";
import styles from "./PanelHeader.module.css";

interface PanelHeaderProps {
  title: string;
  icon?: ReactNode;
  isFloating?: boolean;
  onFloat?: () => void;
  onClose?: () => void;
  children?: ReactNode;
}

export default function PanelHeader({
  title,
  icon,
  isFloating,
  onFloat,
  onClose,
  children,
}: PanelHeaderProps) {
  return (
    <div className={styles.header} data-drag-handle style={isFloating ? { cursor: "grab" } : undefined}>
      {icon}
      <span className={styles.title}>{title}</span>
      {children}
      <div className={styles.actions}>
        {onFloat && !isFloating && (
          <button className={styles.btn} onClick={(e) => { e.stopPropagation(); onFloat(); }} title="desacoplar janela">
            <Maximize2 size={11} />
          </button>
        )}
        {onClose && (
          <button className={styles.btn} onClick={(e) => { e.stopPropagation(); onClose(); }} title="fechar">
            <X size={11} />
          </button>
        )}
      </div>
    </div>
  );
}
