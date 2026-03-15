"use client";

import { ArrowUp, Folder, Check, X } from "lucide-react";
import type { BrowseResult } from "@/types";
import styles from "./FolderBrowser.module.css";

interface FolderBrowserProps {
  browseResult: BrowseResult;
  onNavigate: (path: string) => void;
  onSelect: (path: string) => void;
  onClose: () => void;
  title?: string;
}

export default function FolderBrowser({
  browseResult,
  onNavigate,
  onSelect,
  onClose,
  title,
}: FolderBrowserProps) {
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <span>{title || "selecionar pasta"}</span>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className={styles.pathBar}>
          {browseResult.parent && (
            <button
              className={styles.navBtn}
              onClick={() => onNavigate(browseResult.parent!)}
            >
              <ArrowUp size={14} />
            </button>
          )}
          <span className={styles.currentPath}>{browseResult.current}</span>
          <button
            className={styles.selectBtn}
            onClick={() => onSelect(browseResult.current)}
          >
            <Check size={14} />
            abrir aqui
          </button>
        </div>

        <div className={styles.list}>
          {browseResult.directories.map((dir) => (
            <button
              key={dir.path}
              className={styles.dirItem}
              onClick={() => onNavigate(dir.path)}
            >
              <Folder size={14} />
              {dir.name}
            </button>
          ))}
          {browseResult.directories.length === 0 && (
            <div className={styles.empty}>nenhum subdiretório</div>
          )}
        </div>
      </div>
    </div>
  );
}
