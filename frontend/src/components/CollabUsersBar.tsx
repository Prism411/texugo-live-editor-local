"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Eye, EyeOff, Link2, Check } from "lucide-react";
import { createShareToken } from "@/lib/api";
import type { CollabUser, CollabStatus } from "@/hooks/useCollaboration";
import styles from "./CollabUsersBar.module.css";

interface CollabUsersBarProps {
  status: CollabStatus;
  users: CollabUser[];
  localUserName: string;
  localUserColor: string;
  showCursors: boolean;
  onToggleCursors: (show: boolean) => void;
  onGoToUser: (clientId: number) => void;
  hostIp: string | null;
  workspace?: string;
  activeFile?: string | null;
}

export default function CollabUsersBar({
  status,
  users,
  localUserName,
  localUserColor,
  showCursors,
  onToggleCursors,
  onGoToUser,
  hostIp,
  workspace,
  activeFile,
}: CollabUsersBarProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [expanded]);

  const handleShare = useCallback(async () => {
    if (!workspace || !hostIp) return;
    try {
      const { token } = await createShareToken(workspace, activeFile || null);
      const port = window.location.port || "3510";
      const link = `http://${hostIp}:${port}?join=${token}`;
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: copiar endereço LAN
      const port = window.location.port || "3510";
      await navigator.clipboard.writeText(`http://${hostIp}:${port}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [workspace, activeFile, hostIp]);

  if (status === "disabled" || status === "disconnected") return null;

  const totalUsers = users.length + 1;

  return (
    <div className={styles.bar} ref={panelRef}>
      <button
        className={styles.trigger}
        onClick={() => setExpanded(!expanded)}
        title={`${totalUsers} colaborador${totalUsers > 1 ? "es" : ""}`}
      >
        <span className={styles.dot} style={{ background: localUserColor, borderColor: localUserColor }} />
        {users.map((u) => (
          <span key={u.id} className={styles.dot} style={{ background: u.color, borderColor: u.color }} />
        ))}
        {status === "connecting" && <span className={styles.connectingDot} />}
      </button>

      {expanded && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <span>{totalUsers} online</span>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                className={styles.cursorToggle}
                onClick={handleShare}
                title="copiar link de convite"
              >
                {copied ? <Check size={12} /> : <Link2 size={12} />}
              </button>
              <button
                className={styles.cursorToggle}
                onClick={() => onToggleCursors(!showCursors)}
                title={showCursors ? "ocultar cursores remotos" : "mostrar cursores remotos"}
              >
                {showCursors ? <Eye size={12} /> : <EyeOff size={12} />}
              </button>
            </div>
          </div>

          {hostIp && (
            <div className={styles.lanInfo}>
              <span className={styles.lanLabel}>LAN</span>
              <code>{hostIp}:{window.location.port || "3510"}</code>
            </div>
          )}

          <div className={styles.user}>
            <span className={styles.userDot} style={{ background: localUserColor }} />
            <span className={styles.userName}>{localUserName || "voce"}</span>
            <span className={styles.youBadge}>voce</span>
          </div>

          {users.map((u) => (
            <button
              key={u.id}
              className={styles.userBtn}
              onClick={() => { onGoToUser(u.id); setExpanded(false); }}
              title={`ir ate ${u.name}`}
            >
              <span className={styles.userDot} style={{ background: u.color }} />
              <span className={styles.userName}>{u.name}</span>
              <span className={styles.goToHint}>ir</span>
            </button>
          ))}

          {users.length === 0 && (
            <span className={styles.empty}>copie o link para convidar colaboradores</span>
          )}
        </div>
      )}
    </div>
  );
}
