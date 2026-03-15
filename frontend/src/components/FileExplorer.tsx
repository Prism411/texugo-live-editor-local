"use client";

import { useState } from "react";
import { ChevronRight, ChevronDown, File, Folder, FolderOpen } from "lucide-react";
import type { FileNode } from "@/lib/api";

interface FileExplorerProps {
  tree: FileNode[];
  activeFile: string | null;
  onFileSelect: (path: string) => void;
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
  const isTexFile = node.name.endsWith(".tex") || node.name.endsWith(".bib") || node.name.endsWith(".sty") || node.name.endsWith(".cls");

  if (node.type === "directory") {
    return (
      <>
        <button
          className={`file-item directory`}
          onClick={() => setExpanded(!expanded)}
          style={{ paddingLeft: 12 + depth * 16 }}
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

  return (
    <button
      className={`file-item${isActive ? " active" : ""}`}
      onClick={() => onFileSelect(node.path)}
      style={{
        paddingLeft: 12 + depth * 16,
        opacity: isTexFile ? 1 : 0.6,
      }}
    >
      <File size={14} />
      {node.name}
    </button>
  );
}

export default function FileExplorer({ tree, activeFile, onFileSelect }: FileExplorerProps) {
  return (
    <div className="file-explorer">
      <div className="file-explorer-header">workspace</div>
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
        <div style={{ padding: "12px", fontSize: 12, color: "var(--text-muted)" }}>
          nenhum arquivo encontrado no workspace
        </div>
      )}
    </div>
  );
}
