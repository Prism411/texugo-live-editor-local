"use client";

import { PanelResizeHandle } from "react-resizable-panels";
import styles from "./ResizeHandle.module.css";

interface ResizeHandleProps {
  direction?: "horizontal" | "vertical";
}

export default function ResizeHandle({ direction = "horizontal" }: ResizeHandleProps) {
  return (
    <PanelResizeHandle
      className={direction === "horizontal" ? styles.horizontal : styles.vertical}
    />
  );
}
