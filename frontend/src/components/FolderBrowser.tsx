"use client";

import { useState } from "react";
import { ArrowUp, Folder, Check, X, FolderPlus, Trash2 } from "lucide-react";
import { createDirectory, removeDirectory } from "@/lib/api";
import type { BrowseResult } from "@/types";
import styles from "./FolderBrowser.module.css";

interface FolderBrowserProps {
  browseResult: BrowseResult;
  onNavigate: (path: string) => void;
  onSelect: (path: string) => void;
  onClose: () => void;
  title?: string;
  selectLabel?: string;
}

export default function FolderBrowser({
  browseResult,
  onNavigate,
  onSelect,
  onClose,
  title,
  selectLabel,
}: FolderBrowserProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      const result = await createDirectory(browseResult.current, newName.trim());
      setCreating(false);
      setNewName("");
      setError("");
      onNavigate(result.path);
    } catch (e) {
      setError(e instanceof Error ? e.message : "erro ao criar pasta");
    }
  };

  const handleDelete = async (path: string, name: string) => {
    if (!confirm(`excluir pasta "${name}" e todo seu conteúdo?`)) return;
    try {
      await removeDirectory(path);
      onNavigate(browseResult.current);
    } catch {
      setError("erro ao excluir pasta");
    }
  };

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
            className={styles.navBtn}
            onClick={() => setCreating(true)}
            title="criar nova pasta"
          >
            <FolderPlus size={14} />
          </button>
          <button
            className={styles.selectBtn}
            onClick={() => onSelect(browseResult.current)}
          >
            <Check size={14} />
            {selectLabel || "abrir aqui"}
          </button>
        </div>

        {error && (
          <div className={styles.error}>{error}</div>
        )}

        {creating && (
          <div className={styles.createBar}>
            <input
              autoFocus
              className={styles.createInput}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
                if (e.key === "Escape") { setCreating(false); setNewName(""); }
              }}
              placeholder="nome da nova pasta..."
            />
            <button className={styles.selectBtn} onClick={handleCreate} disabled={!newName.trim()}>
              criar
            </button>
            <button className={styles.navBtn} onClick={() => { setCreating(false); setNewName(""); }}>
              <X size={14} />
            </button>
          </div>
        )}

        <div className={styles.list}>
          {browseResult.directories.map((dir) => (
            <div key={dir.path} className={styles.dirRow}>
              <button
                className={styles.dirItem}
                onClick={() => onNavigate(dir.path)}
              >
                <Folder size={14} />
                {dir.name}
              </button>
              <button
                className={styles.deleteBtn}
                onClick={() => handleDelete(dir.path, dir.name)}
                title="excluir pasta"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          {browseResult.directories.length === 0 && (
            <div className={styles.empty}>nenhum subdiretório</div>
          )}
        </div>
      </div>
    </div>
  );
}
