"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown, File, FileText, Folder, FolderOpen } from "lucide-react";
import type { FileNode } from "@/types";
import styles from "./FileExplorer.module.css";

interface FileExplorerProps {
  tree: FileNode[];
  activeFile: string | null;
  onFileSelect: (path: string) => void;
}

const RELEVANT_EXTENSIONS = new Set([".tex", ".bib", ".sty", ".cls", ".pdf"]);

function isRelevant(name: string): boolean {
  const ext = name.slice(name.lastIndexOf("."));
  return RELEVANT_EXTENSIONS.has(ext);
}

function isPdf(name: string): boolean {
  return name.endsWith(".pdf");
}

function FileTreeItem({
  node,
  depth,
  activeFile,
  onFileSelect,
}: {
  node: FileNode;
  depth: number;
  activeFile: string | null;
  onFileSelect: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth === 0);
  const isActive = activeFile === node.path;
  const indent = { paddingLeft: 12 + depth * 16 };

  if (node.type === "directory") {
    return (
      <>
        <button
          className={`${styles.item} ${styles.itemDirectory}`}
          onClick={() => setExpanded(!expanded)}
          style={indent}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {expanded ? <FolderOpen size={14} /> : <Folder size={14} />}
          {node.name}
        </button>
        {expanded &&
          node.children?.map((child) => (
            <FileTreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              activeFile={activeFile}
              onFileSelect={onFileSelect}
            />
          ))}
      </>
    );
  }

  const itemClass = isActive ? styles.itemActive : styles.item;
  const dimClass = isRelevant(node.name) ? "" : ` ${styles.itemDimmed}`;
  const Icon = isPdf(node.name) ? FileText : File;

  return (
    <button
      className={`${itemClass}${dimClass}`}
      onClick={() => onFileSelect(node.path)}
      style={indent}
    >
      <Icon size={14} />
      {node.name}
    </button>
  );
}

export default function FileExplorer({ tree, activeFile, onFileSelect }: FileExplorerProps) {
  return (
    <div className={styles.explorer}>
      <div className={styles.header}>workspace</div>
      {tree.map((node) => (
        <FileTreeItem
          key={node.path}
          node={node}
          depth={0}
          activeFile={activeFile}
          onFileSelect={onFileSelect}
        />
      ))}
      {tree.length === 0 && (
        <div className={styles.emptyMessage}>
          nenhum arquivo encontrado no workspace
        </div>
      )}
    </div>
  );
}
