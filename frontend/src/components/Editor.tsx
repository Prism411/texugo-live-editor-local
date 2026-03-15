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
import type { SyntaxColors, Annotation } from "@/types";
import styles from "./Editor.module.css";

export interface TextSelection {
  from: number;
  to: number;
  text: string;
  lineFrom: number;
  lineTo: number;
}

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  onSave: () => void;
  onAnnotate?: (selection: TextSelection) => void;
  annotations?: Annotation[];
  fontSize?: number;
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
      backgroundColor: `${color}20`,
      borderBottom: `2px solid ${color}`,
      cursor: "help",
    },
  });
}

function fontSizeTheme(size: number) {
  return EditorView.theme({ ".cm-scroller": { fontSize: `${size}px` } });
}

const DEFAULT_COLORS: SyntaxColors = {
  command: "#cba6f7", bold: "#fab387", italic: "#f5c2e7",
  heading: "#f38ba8", comment: "#6c7086", math: "#94e2d5",
  bracket: "#9399b2", environment: "#f9e2af", string: "#a6e3a1",
  number: "#fab387",
};

function buildAnnotationDecorations(doc: string, annotations: Annotation[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const sorted = annotations
    .filter((a) => a.line && !a.resolved)
    .sort((a, b) => (a.line || 0) - (b.line || 0));

  const lines = doc.split("\n");
  for (const ann of sorted) {
    if (!ann.line) continue;
    const lineNum = Math.min(ann.line, lines.length);
    let pos = 0;
    for (let i = 1; i < lineNum; i++) {
      pos = doc.indexOf("\n", pos) + 1;
    }
    const lineEnd = doc.indexOf("\n", pos);
    const end = lineEnd === -1 ? doc.length : lineEnd;
    if (pos < end) {
      const tooltip = `${ann.author.name}: ${ann.text.split("\n")[0]}`;
      const mark = Decoration.mark({
        class: "cm-annotation-highlight",
        attributes: { title: tooltip },
      });
      builder.add(pos, end, mark);
    }
  }
  return builder.finish();
}

export default function Editor({ content, onChange, onSave, onAnnotate, annotations = [], fontSize = 14, syntaxColors, annotationColor = "#f9e2af" }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const onAnnotateRef = useRef(onAnnotate);

  onChangeRef.current = onChange;
  onSaveRef.current = onSave;
  onAnnotateRef.current = onAnnotate;

  const colors = syntaxColors || DEFAULT_COLORS;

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
        fontSizeCompartment.of(fontSizeTheme(fontSize)),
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
      return {
        from, to,
        text: view.state.sliceDoc(from, to),
        lineFrom: view.state.doc.lineAt(from).number,
        lineTo: view.state.doc.lineAt(to).number,
      };
    };

    // botão flutuante
    const btn = document.createElement("button");
    btn.textContent = "💬 anotar";
    btn.className = "cm-annotate-btn";
    btn.style.cssText = `
      position: absolute; z-index: 50; display: none;
      padding: 4px 10px; font-size: 11px; font-family: inherit;
      background: #f9e2af; color: #1e1e2e; border: none;
      border-radius: 4px; cursor: pointer; font-weight: 600;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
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
          btn.style.display = "block";
        }
      }, 10);
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.target !== btn) btn.style.display = "none";
    };

    el.addEventListener("mouseup", onMouseUp);
    el.addEventListener("mousedown", onMouseDown);
    return () => {
      el.removeEventListener("mouseup", onMouseUp);
      el.removeEventListener("mousedown", onMouseDown);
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
    view.dispatch({ effects: fontSizeCompartment.reconfigure(fontSizeTheme(fontSize)) });
  }, [fontSize]);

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
