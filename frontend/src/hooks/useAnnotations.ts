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
  const [user, setUser] = useState<TexugoUser | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // só identifica quando userName está definido (prefs carregadas)
    if (userName) {
      identifyUser(userName).then(setUser).catch(() => {});
    }
  }, [userName]);

  const loadAnnotations = useCallback(async () => {
    try {
      const data = await fetchAnnotations();
      setAnnotations(data);
    } catch {
      /* silently fail */
    }
  }, []);

  useEffect(() => {
    loadAnnotations();
  }, [loadAnnotations]);

  const addAnnotation = useCallback(async (
    file: string, text: string,
    opts?: { line?: number; lineEnd?: number; charFrom?: number; charTo?: number; selectedText?: string },
  ) => {
    if (!user) return;
    await createAnnotation(file, text, user.id, opts);
    loadAnnotations();
  }, [user, loadAnnotations]);

  const reply = useCallback(async (parentId: string, text: string) => {
    if (!user) return;
    await replyAnnotation(parentId, text, user.id);
    loadAnnotations();
  }, [user, loadAnnotations]);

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
    user,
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
