"use client";

import { useState, useEffect, useCallback } from "react";
import {
  identifyUser,
  fetchAnnotations,
  createAnnotation,
  replyAnnotation,
  resolveAnnotation,
  deleteAnnotation,
} from "@/lib/api";
import type { Annotation, TexugoUser } from "@/types";

export function useAnnotations(userName?: string) {
  const [userId, setUserId] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [visible, setVisible] = useState(false);

  // pegar machine ID — nome sempre vem das prefs (single source of truth)
  useEffect(() => {
    if (!userName) return;
    identifyUser(userName).then((u) => setUserId(u.id)).catch(() => {});
  }, [userName]);

  const loadAnnotations = useCallback(async () => {
    try {
      const data = await fetchAnnotations();
      setAnnotations(data);
    } catch { /* silently fail */ }
  }, []);

  useEffect(() => { loadAnnotations(); }, [loadAnnotations]);

  const addAnnotation = useCallback(async (
    file: string, text: string,
    opts?: { line?: number; lineEnd?: number; charFrom?: number; charTo?: number; selectedText?: string },
  ) => {
    if (!userId) return;
    await createAnnotation(file, text, userId, opts);
    loadAnnotations();
  }, [userId, loadAnnotations]);

  const reply = useCallback(async (parentId: string, text: string) => {
    if (!userId) return;
    await replyAnnotation(parentId, text, userId);
    loadAnnotations();
  }, [userId, loadAnnotations]);

  const resolve = useCallback(async (id: string) => {
    await resolveAnnotation(id);
    loadAnnotations();
  }, [loadAnnotations]);

  const remove = useCallback(async (id: string) => {
    await deleteAnnotation(id);
    loadAnnotations();
  }, [loadAnnotations]);

  const toggle = useCallback(() => {
    setVisible((prev) => !prev);
  }, []);

  return {
    user: userId && userName ? { id: userId, name: userName } as TexugoUser : null,
    annotations,
    visible,
    toggle,
    addAnnotation,
    reply,
    resolve,
    remove,
    loadAnnotations,
  };
}
