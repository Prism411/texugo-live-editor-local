"use client";

import { useEffect, useRef, useCallback } from "react";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, Decoration, ViewPlugin, DecorationSet } from "@codemirror/view";
import { EditorState, Compartment, StateField, StateEffect, RangeSetBuilder } from "@codemirror/state";
import { defaultKeymap, indentWithTab, history, historyKeymap } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching, foldGutter } from "@codemirror/language";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { autocompletion, closeBrackets } from "@codemirror/autocomplete";
import { latex } from "codemirror-lang-latex";
import { oneDarkTheme } from "@codemirror/theme-one-dark";
import { createLatexHighlight } from "@/lib/latex-highlight";
import { DEFAULTS } from "@/hooks/usePreferences";
import type { SyntaxColors, Annotation } from "@/types";
import styles from "./Editor.module.css";

export interface TextSelection {
  from: number;
  to: number;
  text: string;
  lineFrom: number;
  lineTo: number;
  screenX: number;
  screenY: number;
}

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  onSave: () => void;
  onAnnotate?: (selection: TextSelection) => void;
  onAnnotationHover?: (annotation: Annotation | null, pos: { top: number; left: number }) => void;
  annotations?: Annotation[];
  scrollToPos?: number | null;
  fontSize?: number;
  fontFamily?: string;
  syntaxColors?: SyntaxColors;
  annotationColor?: string;
}

const fontSizeCompartment = new Compartment();
const highlightCompartment = new Compartment();
const annotationHighlightsCompartment = new Compartment();
const annotationThemeCompartment = new Compartment();

function annotationTheme(color: string) {
  return EditorView.theme({
    ".cm-annotation-highlight": {
      backgroundColor: `${color}22`,
      borderBottom: `2px solid ${color}`,
    },
  });
}

function editorFontTheme(size: number, family: string) {
  return EditorView.theme({ ".cm-scroller": { fontSize: `${size}px`, fontFamily: `"${family}", monospace` } });
}


function buildAnnotationDecorations(doc: string, annotations: Annotation[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const active = annotations.filter((a) => !a.resolved);

  // ordenar por posição para o RangeSetBuilder
  const ranges: { from: number; to: number; id: string }[] = [];

  for (const ann of active) {
    if (ann.char_from != null && ann.char_to != null && ann.char_from < doc.length) {
      const to = Math.min(ann.char_to, doc.length);
      if (ann.char_from < to) {
        ranges.push({ from: ann.char_from, to, id: ann.id });
      }
    } else if (ann.line) {
      // fallback: marcar todas as linhas de line até line_end
      const lineEnd = ann.line_end || ann.line;
      const lines = doc.split("\n");
      const startLine = Math.min(ann.line, lines.length);
      const endLine = Math.min(lineEnd, lines.length);

      let pos = 0;
      for (let i = 1; i < startLine; i++) pos = doc.indexOf("\n", pos) + 1;
      const from = pos;

      pos = from;
      for (let i = startLine; i <= endLine; i++) {
        const nl = doc.indexOf("\n", pos);
        pos = nl === -1 ? doc.length : nl + 1;
      }
      const to = pos > 0 && doc[pos - 1] === "\n" ? pos - 1 : pos;

      if (from < to) {
        ranges.push({ from, to, id: ann.id });
      }
    }
  }

  // ordenar por posição (obrigatório para RangeSetBuilder)
  ranges.sort((a, b) => a.from - b.from || a.to - b.to);

  for (const r of ranges) {
    builder.add(r.from, r.to, Decoration.mark({
      class: "cm-annotation-highlight",
      attributes: { "data-annotation-id": r.id },
    }));
  }

  return builder.finish();
}

export default function Editor({ content, onChange, onSave, onAnnotate, onAnnotationHover, annotations = [], scrollToPos, fontSize = DEFAULTS.fontSize, fontFamily = DEFAULTS.fontFamily, syntaxColors, annotationColor = DEFAULTS.annotationColor }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const onAnnotateRef = useRef(onAnnotate);
  const onAnnotationHoverRef = useRef(onAnnotationHover);
  const annotationsRef = useRef(annotations);

  onChangeRef.current = onChange;
  onSaveRef.current = onSave;
  onAnnotateRef.current = onAnnotate;
  onAnnotationHoverRef.current = onAnnotationHover;
  annotationsRef.current = annotations;

  const colors = syntaxColors || DEFAULTS.syntaxColors;

  const saveKeymap = useCallback(() => {
    return keymap.of([
      { key: "Mod-s", run: () => { onSaveRef.current(); return true; } },
      { key: "Mod-Enter", run: () => { onSaveRef.current(); return true; } },
    ]);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        foldGutter(),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        highlightSelectionMatches(),
        latex(),
        oneDarkTheme,
        highlightCompartment.of(createLatexHighlight(colors)),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        fontSizeCompartment.of(editorFontTheme(fontSize, fontFamily)),
        annotationHighlightsCompartment.of([]),
        annotationThemeCompartment.of(annotationTheme(annotationColor)),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        saveKeymap(),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          "&": { height: "100%" },
          ".cm-scroller": { overflow: "auto" },
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;
    return () => { view.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // detectar seleção de texto e mostrar botão de anotar
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const getSelection = (): TextSelection | null => {
      const view = viewRef.current;
      if (!view) return null;
      const { from, to } = view.state.selection.main;
      if (from === to) return null;
      const coords = view.coordsAtPos(to);
      return {
        from, to,
        text: view.state.sliceDoc(from, to),
        lineFrom: view.state.doc.lineAt(from).number,
        lineTo: view.state.doc.lineAt(to).number,
        screenX: coords?.left || 200,
        screenY: coords?.top || 200,
      };
    };

    // botão flutuante
    const btn = document.createElement("button");
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> anotar`;
    btn.style.cssText = `
      position: absolute; z-index: 50; display: none;
      padding: 3px 10px; font-size: 10px; font-family: inherit;
      background: var(--accent, #89b4fa); color: var(--bg-primary, #1e1e2e);
      border: none; border-radius: 4px; cursor: pointer; font-weight: 600;
      box-shadow: 0 2px 8px rgba(0,0,0,0.4); line-height: 1;
      display: none; align-items: center; gap: 4px;
    `;
    el.style.position = "relative";
    el.appendChild(btn);

    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const sel = getSelection();
      if (sel) onAnnotateRef.current?.(sel);
      btn.style.display = "none";
    });

    const onMouseUp = () => {
      setTimeout(() => {
        const sel = getSelection();
        if (!sel) { btn.style.display = "none"; return; }
        const view = viewRef.current;
        if (!view) return;
        const coords = view.coordsAtPos(sel.to);
        if (coords) {
          const rect = el.getBoundingClientRect();
          btn.style.left = `${coords.left - rect.left}px`;
          btn.style.top = `${coords.top - rect.top - 30}px`;
          btn.style.display = "flex";
        }
      }, 10);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== btn) btn.style.display = "none";
    };

    // hover para mostrar popup de anotação
    let hoverTimeout: ReturnType<typeof setTimeout> | null = null;
    let lastHoveredId: string | null = null;

    const onMouseMove = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest?.(".cm-annotation-highlight") as HTMLElement | null;
      const annId = target?.getAttribute("data-annotation-id");

      if (annId && annId !== lastHoveredId) {
        lastHoveredId = annId;
        if (hoverTimeout) clearTimeout(hoverTimeout);
        hoverTimeout = setTimeout(() => {
          const ann = annotationsRef.current.find((a) => a.id === annId);
          if (ann) {
            onAnnotationHoverRef.current?.(ann, { top: e.clientY, left: e.clientX });
          }
        }, 300);
      } else if (!annId && lastHoveredId) {
        lastHoveredId = null;
        if (hoverTimeout) clearTimeout(hoverTimeout);
      }
    };

    el.addEventListener("mouseup", onMouseUp);
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("mousemove", onMouseMove);
    return () => {
      el.removeEventListener("mouseup", onMouseUp);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("mousemove", onMouseMove);
      if (hoverTimeout) clearTimeout(hoverTimeout);
      btn.remove();
    };
  }, []);

  // atualizar cores
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: highlightCompartment.reconfigure(createLatexHighlight(colors)) });
  }, [colors]);

  // atualizar fontSize
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: fontSizeCompartment.reconfigure(editorFontTheme(fontSize, fontFamily)) });
  }, [fontSize, fontFamily]);

  // atualizar cor de anotações
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: annotationThemeCompartment.reconfigure(annotationTheme(annotationColor)) });
  }, [annotationColor]);

  // atualizar highlights de anotações
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const decos = buildAnnotationDecorations(view.state.doc.toString(), annotations);
    view.dispatch({
      effects: annotationHighlightsCompartment.reconfigure(
        ViewPlugin.fromClass(class { decorations = decos; }, { decorations: (v) => v.decorations })
      ),
    });
  }, [annotations]);

  // scroll até posição (para ir até anotação)
  useEffect(() => {
    const view = viewRef.current;
    if (!view || scrollToPos == null) return;
    const pos = Math.min(scrollToPos, view.state.doc.length);
    view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: "center" }),
    });
  }, [scrollToPos]);

  // atualizar conteúdo
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentContent = view.state.doc.toString();
    if (currentContent !== content) {
      view.dispatch({ changes: { from: 0, to: currentContent.length, insert: content } });
    }
  }, [content]);

  return <div ref={containerRef} className={styles.container} />;
}
