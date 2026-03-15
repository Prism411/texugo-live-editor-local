"use client";

import { useEffect, useRef, useCallback } from "react";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { defaultKeymap, indentWithTab, history, historyKeymap } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching, foldGutter } from "@codemirror/language";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { autocompletion, closeBrackets } from "@codemirror/autocomplete";
import { latex } from "codemirror-lang-latex";
import { oneDarkTheme } from "@codemirror/theme-one-dark";
import { createLatexHighlight } from "@/lib/latex-highlight";
import type { SyntaxColors } from "@/types";
import styles from "./Editor.module.css";

interface EditorProps {
  content: string;
  onChange: (content: string) => void;
  onSave: () => void;
  fontSize?: number;
  syntaxColors?: SyntaxColors;
}

const fontSizeCompartment = new Compartment();
const highlightCompartment = new Compartment();

function fontSizeTheme(size: number) {
  return EditorView.theme({
    ".cm-scroller": { fontSize: `${size}px` },
  });
}

const DEFAULT_COLORS: SyntaxColors = {
  command: "#cba6f7", bold: "#fab387", italic: "#f5c2e7",
  heading: "#f38ba8", comment: "#6c7086", math: "#94e2d5",
  bracket: "#9399b2", environment: "#f9e2af", string: "#a6e3a1",
  number: "#fab387",
};

export default function Editor({ content, onChange, onSave, fontSize = 14, syntaxColors }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);

  onChangeRef.current = onChange;
  onSaveRef.current = onSave;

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

  // atualizar cores dinamicamente
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: highlightCompartment.reconfigure(createLatexHighlight(colors)),
    });
  }, [colors]);

  // atualizar fontSize
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: fontSizeCompartment.reconfigure(fontSizeTheme(fontSize)),
    });
  }, [fontSize]);

  // atualizar conteúdo
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentContent = view.state.doc.toString();
    if (currentContent !== content) {
      view.dispatch({
        changes: { from: 0, to: currentContent.length, insert: content },
      });
    }
  }, [content]);

  return <div ref={containerRef} className={styles.container} />;
}
