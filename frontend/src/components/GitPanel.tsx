"use client";

import { useState, useEffect, useCallback } from "react";
import { GitBranch, Upload, Download, Plus, RefreshCw, GitCommit as GitCommitIcon, Archive, ChevronDown } from "lucide-react";
import {
  gitStatus,
  gitInit,
  gitCommit,
  gitPush,
  gitPull,
  gitLog,
  gitBranches,
  gitCheckout,
  gitCreateBranch,
  gitStash,
  gitRemoteAdd,
  gitRemotes,
} from "@/lib/api";
import type { GitStatus, GitCommit } from "@/types";
import styles from "./GitPanel.module.css";

import PanelHeader from "./PanelHeader";

interface GitPanelProps {
  onLog: (msg: string, isError: boolean) => void;
  onFloat?: () => void;
  onDock?: () => void;
  onClose?: () => void;
  isFloating?: boolean;
}

export default function GitPanel({ onLog, onFloat, onDock, onClose, isFloating }: GitPanelProps) {
  const [status, setStatus] = useState<GitStatus>({ is_repo: false });
  const [commits, setCommits] = useState<GitCommit[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [currentBranch, setCurrentBranch] = useState("");
  const [commitMsg, setCommitMsg] = useState("");
  const [newBranchName, setNewBranchName] = useState("");
  const [showBranches, setShowBranches] = useState(false);
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState("");
  const [showRemoteAdd, setShowRemoteAdd] = useState(false);
  const [hasRemote, setHasRemote] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await gitStatus();
      setStatus(s);
      if (s.is_repo) {
        const [logResult, branchResult, remotesResult] = await Promise.all([
          gitLog(15), gitBranches(), gitRemotes(),
        ]);
        setCommits(logResult.commits);
        setBranches(branchResult.branches);
        setCurrentBranch(branchResult.current);
        setHasRemote(remotesResult.remotes.length > 0);
      }
    } catch { /* silently fail */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const run = async (label: string, fn: () => Promise<{ success: boolean; stdout: string; stderr: string }>) => {
    setLoading(true);
    try {
      const result = await fn();
      onLog(
        result.success
          ? `✓ ${label}: ${result.stdout || "ok"}`
          : `✗ ${label}: ${result.stderr || result.stdout || "erro"}`,
        !result.success
      );
      refresh();
    } catch {
      onLog(`✗ ${label}: erro de conexão`, true);
    } finally {
      setLoading(false);
    }
  };

  if (!status.is_repo) {
    return (
      <div className={styles.panel}>
        <PanelHeader title="git" icon={<GitBranch size={12} />} onFloat={onFloat} onDock={onDock} onClose={onClose} isFloating={isFloating} />
        <div className={styles.empty}>
          <p>nenhum repositório git nesta pasta</p>
          <button className={styles.initBtn} onClick={() => run("git init", gitInit)} disabled={loading}>
            <Plus size={14} />
            {loading ? "inicializando..." : "inicializar repositório"}
          </button>
          <p className={styles.emptyHint}>cria um repositório git para controle de versão</p>
        </div>
      </div>
    );
  }

  const changedCount = status.changed_files?.length || 0;
  const repoName = status.repo_root?.split("/").pop() || "";

  return (
    <div className={styles.panel}>
      <PanelHeader title="git" icon={<GitBranch size={12} />} onFloat={onFloat} onDock={onDock} onClose={onClose} isFloating={isFloating}>
        <button className={styles.branchBtn} onClick={() => setShowBranches(!showBranches)}>
          {currentBranch || "detached"} <ChevronDown size={10} />
        </button>
        <button className={styles.iconBtn} onClick={refresh} title="atualizar" disabled={loading}>
          <RefreshCw size={12} />
        </button>
      </PanelHeader>

      {/* info de subdir */}
      {status.is_subdir && (
        <div className={styles.subdirInfo}>
          repo: <strong>{repoName}</strong>
        </div>
      )}

      {/* dropdown de branches */}
      {showBranches && (
        <div className={styles.branchList}>
          {branches.map((b) => (
            <button
              key={b}
              className={`${styles.branchItem} ${b === currentBranch ? styles.branchActive : ""}`}
              onClick={() => {
                if (b !== currentBranch) run(`checkout ${b}`, () => gitCheckout(b));
                setShowBranches(false);
              }}
            >
              {b}
            </button>
          ))}
          <div className={styles.branchDivider} />
          {showNewBranch ? (
            <div className={styles.newBranchRow}>
              <input
                autoFocus
                className={styles.branchInput}
                value={newBranchName}
                onChange={(e) => setNewBranchName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newBranchName.trim()) {
                    run(`branch ${newBranchName}`, () => gitCreateBranch(newBranchName.trim()));
                    setNewBranchName("");
                    setShowNewBranch(false);
                    setShowBranches(false);
                  }
                  if (e.key === "Escape") setShowNewBranch(false);
                }}
                placeholder="nome da branch..."
              />
            </div>
          ) : (
            <button className={styles.branchItem} onClick={() => setShowNewBranch(true)}>
              <Plus size={12} /> nova branch
            </button>
          )}
        </div>
      )}

      {/* changed files */}
      {changedCount > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>alterações ({changedCount})</div>
          <div className={styles.fileList}>
            {status.changed_files!.map((f) => (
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
          title="commit"
        >
          <GitCommitIcon size={14} />
        </button>
      </div>

      {/* remote warning */}
      {!hasRemote && (
        <div className={styles.remoteWarning}>
          {showRemoteAdd ? (
            <div className={styles.remoteAddRow}>
              <input
                autoFocus
                className={styles.branchInput}
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && remoteUrl.trim()) {
                    run("remote add", () => gitRemoteAdd("origin", remoteUrl.trim()));
                    setRemoteUrl("");
                    setShowRemoteAdd(false);
                  }
                  if (e.key === "Escape") setShowRemoteAdd(false);
                }}
                placeholder="https://github.com/user/repo.git"
              />
            </div>
          ) : (
            <button className={styles.remoteBtn} onClick={() => setShowRemoteAdd(true)}>
              <Plus size={12} /> adicionar remote origin
            </button>
          )}
        </div>
      )}

      {/* ações */}
      <div className={styles.actions}>
        <button className={styles.actionBtn} onClick={() => run("push", () => gitPush())} disabled={loading || !hasRemote} title={hasRemote ? "push" : "adicione um remote primeiro"}>
          <Upload size={12} /> push
        </button>
        <button className={styles.actionBtn} onClick={() => run("pull", () => gitPull())} disabled={loading || !hasRemote} title={hasRemote ? "pull" : "adicione um remote primeiro"}>
          <Download size={12} /> pull
        </button>
        <button className={styles.actionBtn} onClick={() => run("stash", () => gitStash("push"))} disabled={loading} title="stash">
          <Archive size={12} /> stash
        </button>
      </div>

      {/* log */}
      {commits.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionTitle}>commits</div>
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
