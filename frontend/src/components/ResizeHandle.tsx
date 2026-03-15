"use client";

import { Separator } from "react-resizable-panels";

import styles from "./ResizeHandle.module.css";

interface ResizeHandleProps {
  direction?: "horizontal" | "vertical";
}

export default function ResizeHandle({ direction = "horizontal" }: ResizeHandleProps) {
  return (
    <Separator
      className={direction === "horizontal" ? styles.horizontal : styles.vertical}
    />
  );
}
