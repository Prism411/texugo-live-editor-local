"use client";

import { Folder, FolderOpen, Trash2, Clock } from "lucide-react";
import type { RecentProject } from "@/types";
import styles from "./ProjectList.module.css";

interface ProjectListProps {
  recentProjects: RecentProject[];
  onOpenProject: (path: string) => void;
  onBrowse: () => void;
  onRemoveRecent: (path: string) => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProjectList({
  recentProjects,
  onOpenProject,
  onBrowse,
  onRemoveRecent,
}: ProjectListProps) {
  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <h1 className={styles.title}>texugo</h1>
        <p className={styles.subtitle}>editor LaTeX local</p>
      </div>

      <button className={styles.openBtn} onClick={onBrowse}>
        <FolderOpen size={18} />
        abrir pasta...
      </button>

      {recentProjects.length > 0 && (
        <div className={styles.recentSection}>
          <h2 className={styles.recentTitle}>
            <Clock size={14} />
            projetos recentes
          </h2>
          <div className={styles.projectGrid}>
            {recentProjects.map((project) => (
              <div key={project.path} className={styles.projectCard}>
                <button
                  className={styles.projectBtn}
                  onClick={() => onOpenProject(project.path)}
                >
                  <Folder size={20} />
                  <div className={styles.projectInfo}>
                    <span className={styles.projectName}>{project.name}</span>
                    <span className={styles.projectPath}>{project.path}</span>
                    <span className={styles.projectDate}>
                      {formatDate(project.last_opened)}
                    </span>
                  </div>
                </button>
                <button
                  className={styles.removeBtn}
                  onClick={() => onRemoveRecent(project.path)}
                  title="remover dos recentes"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
