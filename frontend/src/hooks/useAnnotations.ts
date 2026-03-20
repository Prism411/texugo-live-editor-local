/**
 * Hook para o sistema de anotações colaborativas.
 *
 * Identifica o usuário automaticamente por machine hash (sem login) e
 * gerencia CRUD de anotações vinculadas a arquivos e posições no texto.
 *
 * O userName vem das preferências (fonte única de verdade) e é passado
 * para o backend na identificação — assim o nome exibido nas anotações
 * é sempre o mais atual configurado pelo usuário.
 *
 * Notifica outros clientes via WS broadcast quando muta annotations.
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import {
  identifyUser,
  fetchAnnotations,
  createAnnotation,
  replyAnnotation,
  resolveAnnotation,
  deleteAnnotation,
  updateAnnotationPositions,
} from "@/lib/api";
import type { Annotation, TexugoUser } from "@/types";

export function useAnnotations(userName?: string, broadcastChange?: () => void) {
  const [userId, setUserId] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [visible, setVisible] = useState(false);

  // Identificação por machine hash — nome sempre vem das prefs
  useEffect(() => {
    if (!userName) return;
    identifyUser(userName).then((u) => setUserId(u.id)).catch(() => {});
  }, [userName]);

  const loadAnnotations = useCallback(async () => {
    try {
      const data = await fetchAnnotations();
      setAnnotations(data);
    } catch { /* mantém lista anterior se falhar */ }
  }, []);

  useEffect(() => { loadAnnotations(); }, [loadAnnotations]);

  const notifyChange = useCallback(() => {
    broadcastChange?.();
  }, [broadcastChange]);

  const addAnnotation = useCallback(async (
    file: string, text: string,
    opts?: { line?: number; lineEnd?: number; charFrom?: number; charTo?: number; selectedText?: string },
  ) => {
    if (!userId) throw new Error("configure seu nome em configurações antes de anotar");
    await createAnnotation(file, text, userId, opts);
    loadAnnotations();
    notifyChange();
  }, [userId, loadAnnotations, notifyChange]);

  const reply = useCallback(async (parentId: string, text: string) => {
    if (!userId) return;
    await replyAnnotation(parentId, text, userId);
    loadAnnotations();
    notifyChange();
  }, [userId, loadAnnotations, notifyChange]);

  const resolve = useCallback(async (id: string) => {
    await resolveAnnotation(id);
    loadAnnotations();
    notifyChange();
  }, [loadAnnotations, notifyChange]);

  const remove = useCallback(async (id: string) => {
    await deleteAnnotation(id);
    loadAnnotations();
    notifyChange();
  }, [loadAnnotations, notifyChange]);

  const updatePositions = useCallback(async (
    updates: Array<{ id: string; charFrom: number; charTo: number }>,
  ) => {
    try {
      await updateAnnotationPositions(
        updates.map((u) => ({ id: u.id, char_from: u.charFrom, char_to: u.charTo })),
      );
    } catch { /* posições serão corrigidas no próximo load */ }
  }, []);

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
    updatePositions,
  };
}
