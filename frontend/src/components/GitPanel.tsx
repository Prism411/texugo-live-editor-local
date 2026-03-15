"use client";

import { useState, useEffect, useCallback } from "react";
import { GitBranch, Upload, Download, Plus, RefreshCw } from "lucide-react";
import {
  gitStatus,
  gitInit,
  gitCommit,
  gitPush,
  gitPull,
  gitLog,
} from "@/lib/api";
import type { GitStatus, GitCommit } from "@/types";
import styles from "./GitPanel.module.css";

interface GitPanelProps {
  onLog: (msg: string, isError: boolean) => void;
}

export default function GitPanel({ onLog }: GitPanelProps) {
  const [status, setStatus] = useState<GitStatus>({ is_repo: false });
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [commitMsg, setCommitMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await gitStatus();
      setStatus(s);
      if (s.is_repo) {
        const log = await gitLog(10);
        setCommits(log.commits);
      }
    } catch { /* silently fail */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const run = async (label: string, fn: () => Promise<{ success: boolean; stdout: string; stderr: string }>) => {
    setLoading(true);
    try {
      const result = await fn();
      onLog(`${label}: ${result.stdout || result.stderr}`, !result.success);
      refresh();
    } catch {
      onLog(`${label}: erro de conexão`, true);
    } finally {
      setLoading(false);
    }
  };

  if (!status.is_repo) {
    return (
      <div className={styles.panel}>
        <div className={styles.header}>
          <GitBranch size={14} />
          <span>git</span>
        </div>
        <div className={styles.empty}>
          <p>nenhum repositório git</p>
          <button className={styles.initBtn} onClick={() => run("git init", gitInit)}>
            <Plus size={14} />
            inicializar repositório
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <GitBranch size={14} />
        <span>{status.branch || "detached"}</span>
        <button className={styles.iconBtn} onClick={refresh} title="atualizar" disabled={loading}>
          <RefreshCw size={12} />
        </button>
      </div>

      {/* changed files */}
      {status.changed_files && status.changed_files.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>alterações ({status.changed_files.length})</div>
          <div className={styles.fileList}>
            {status.changed_files.map((f) => (
              <div key={f.file} className={styles.fileItem}>
                <span className={styles.fileStatus}>{f.status}</span>
                <span className={styles.fileName}>{f.file}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* commit */}
      <div className={styles.commitArea}>
        <input
          className={styles.commitInput}
          value={commitMsg}
          onChange={(e) => setCommitMsg(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && commitMsg.trim()) {
              run("commit", () => gitCommit(commitMsg));
              setCommitMsg("");
            }
          }}
          placeholder="mensagem do commit..."
          disabled={loading}
        />
        <button
          className={styles.commitBtn}
          onClick={() => { run("commit", () => gitCommit(commitMsg)); setCommitMsg(""); }}
          disabled={!commitMsg.trim() || loading}
        >
          commit
        </button>
      </div>

      {/* push/pull */}
      <div className={styles.actions}>
        <button className={styles.actionBtn} onClick={() => run("push", () => gitPush())} disabled={loading}>
          <Upload size={12} /> push
        </button>
        <button className={styles.actionBtn} onClick={() => run("pull", () => gitPull())} disabled={loading}>
          <Download size={12} /> pull
        </button>
      </div>

      {/* commits log */}
      {commits.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>commits recentes</div>
          <div className={styles.commitList}>
            {commits.map((c) => (
              <div key={c.hash} className={styles.commitItem}>
                <span className={styles.commitHash}>{c.hash}</span>
                <span className={styles.commitMessage}>{c.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
