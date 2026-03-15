"use client";

import { useEffect, useState } from "react";
import { Folder, FolderOpen, Trash2, Clock, FileText, Settings } from "lucide-react";
import TexugoIcon from "./TexugoIcon";
import { fetchTemplates } from "@/lib/api";
import type { RecentProject, Template } from "@/types";
import styles from "./ProjectList.module.css";

interface ProjectListProps {
  recentProjects: RecentProject[];
  onOpenProject: (path: string) => void;
  onBrowse: () => void;
  onRemoveRecent: (path: string) => void;
  onUseTemplate?: (templateId: string) => void;
  onOpenSettings?: () => void;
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
  onUseTemplate,
  onOpenSettings,
}: ProjectListProps) {
  const [templates, setTemplates] = useState<Template[]>([]);

  useEffect(() => {
    fetchTemplates().then(setTemplates).catch(() => {});
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.hero}>
        <TexugoIcon size={64} />
        <h1 className={styles.title}>texugo</h1>
        <p className={styles.subtitle}>editor LaTeX local</p>
      </div>

      <div className={styles.heroActions}>
        <button className={styles.openBtn} onClick={onBrowse}>
          <FolderOpen size={18} />
          abrir pasta...
        </button>
        <button className={styles.settingsBtn} onClick={onOpenSettings} title="configurações globais">
          <Settings size={18} />
        </button>
      </div>

      {templates.length > 0 && (
        <div className={styles.templatesSection}>
          <h2 className={styles.sectionTitle}>
            <FileText size={14} />
            templates
          </h2>
          <div className={styles.templateGrid}>
            {templates.map((t) => (
              <button
                key={t.id}
                className={styles.templateCard}
                onClick={() => onUseTemplate?.(t.id)}
              >
                <span className={styles.templateName}>{t.name}</span>
                <span className={styles.templateDesc}>{t.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {recentProjects.length > 0 && (
        <div className={styles.recentSection}>
          <h2 className={styles.sectionTitle}>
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
