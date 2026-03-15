"use client";

import { useState, useEffect, useCallback } from "react";
import {
  identifyUser,
  fetchAnnotations,
  createAnnotation,
  resolveAnnotation,
  deleteAnnotation,
} from "@/lib/api";
import type { Annotation, TexugoUser } from "@/types";

export function useAnnotations() {
  const [user, setUser] = useState<TexugoUser | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    identifyUser().then(setUser).catch(() => {});
  }, []);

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

  const addAnnotation = useCallback(async (file: string, text: string, line?: number) => {
    if (!user) return;
    await createAnnotation(file, text, user.id, line);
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
    resolve,
    remove,
    loadAnnotations,
  };
}
