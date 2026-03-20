"use client";

import { useEffect, useRef, useCallback } from "react";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, Decoration, DecorationSet } from "@codemirror/view";
import { EditorState, Compartment, RangeSetBuilder, StateField, StateEffect, type Extension } from "@codemirror/state";
import { defaultKeymap, indentWithTab, history, historyKeymap } from "@codemirror/commands";
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching, foldGutter } from "@codemirror/language";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { autocompletion, closeBrackets } from "@codemirror/autocomplete";
import { latex } from "codemirror-lang-latex";
import { oneDarkTheme } from "@codemirror/theme-one-dark";
import { createLatexHighlight } from "@/lib/latex-highlight";
import { computeChanges } from "@/lib/text-diff";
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
  /** Quando true, Y.Doc é source of truth — content sync via React state é desabilitado */
  collabMode?: boolean;
  /** Extensions do y-codemirror.next (yCollab + yUndoManagerKeymap). Substitui history(). */
  collabExtensions?: Extension[];
  /** Se false, oculta cursores remotos via CSS (yCollab continua sincronizando) */
  showCollabCursors?: boolean;
  /** Callback quando posições de anotações mudam por edição do documento */
  onPositionsChanged?: (positions: Array<{ id: string; charFrom: number; charTo: number }>) => void;
}

const fontSizeCompartment = new Compartment();
const highlightCompartment = new Compartment();
const annotationThemeCompartment = new Compartment();
const collabCursorsCompartment = new Compartment();

/** CSS to hide remote cursors/selections when showCollabCursors is false */
function collabCursorVisibility(show: boolean) {
  if (show) return EditorView.theme({});
  return EditorView.theme({
    ".cm-ySelection": { display: "none" },
    ".cm-yLineSelection": { display: "none" },
    ".cm-ySelectionCaret": { display: "none" },
    ".cm-ySelectionInfo": { display: "none" },
  });
}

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


interface AnnotationRange {
  from: number;
  to: number;
  id: string;
}

/** Interface mínima compatível com CodeMirror Text */
interface DocLike {
  readonly length: number;
  sliceString(from: number, to?: number): string;
  readonly lines: number;
  line(n: number): { from: number; to: number };
}

function annotationToRange(ann: Annotation, doc: DocLike): AnnotationRange | null {
  const docLength = doc.length;

  // 1. Char-based com validação de texto
  if (ann.char_from != null && ann.char_to != null) {
    const from = ann.char_from;
    const to = ann.char_to;

    if (from >= 0 && to <= docLength && from < to) {
      // Sem selected_text, confia nas posições
      if (!ann.selected_text) {
        return { from, to, id: ann.id };
      }
      // Valida se o texto na posição ainda bate
      const currentText = doc.sliceString(from, to);
      if (currentText === ann.selected_text) {
        return { from, to, id: ann.id };
      }
      // Texto deslocou — busca nas proximidades (±500 chars)
      const searchStart = Math.max(0, from - 500);
      const searchEnd = Math.min(docLength, to + 500);
      const area = doc.sliceString(searchStart, searchEnd);
      const idx = area.indexOf(ann.selected_text);
      if (idx >= 0) {
        const newFrom = searchStart + idx;
        return { from: newFrom, to: newFrom + ann.selected_text.length, id: ann.id };
      }
    }

    // Posições fora dos limites — busca no documento inteiro
    if (ann.selected_text && docLength > 0) {
      const fullText = doc.sliceString(0, docLength);
      const idx = fullText.indexOf(ann.selected_text);
      if (idx >= 0) {
        return { from: idx, to: idx + ann.selected_text.length, id: ann.id };
      }
    }
  }

  // 2. Fallback por linha
  if (ann.line != null && ann.line > 0 && ann.line <= doc.lines) {
    const lineObj = doc.line(ann.line);
    let to = lineObj.to;
    if (ann.line_end != null && ann.line_end > 0 && ann.line_end <= doc.lines) {
      to = doc.line(ann.line_end).to;
    }
    if (lineObj.from < to) {
      return { from: lineObj.from, to, id: ann.id };
    }
  }

  return null;
}

function buildAnnotationDecorations(doc: DocLike, annotations: Annotation[]): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();

  const ranges = annotations
    .filter((a) => !a.resolved && !a.parent_id)
    .map((a) => annotationToRange(a, doc))
    .filter((r): r is AnnotationRange => r !== null)
    .sort((a, b) => a.from - b.from || a.to - b.to);

  for (const r of ranges) {
    builder.add(r.from, r.to, Decoration.mark({
      class: "cm-annotation-highlight",
      attributes: { "data-annotation-id": r.id },
    }));
  }

  return builder.finish();
}

/** Effect para injetar anotações vindas do backend no StateField */
const setAnnotationsEffect = StateEffect.define<Annotation[]>();

/**
 * StateField que mantém as decorações de anotações e as mapeia automaticamente
 * quando o documento muda (inserção, deleção, etc.). Isso garante que as
 * marcações acompanham o texto mesmo durante edição contínua.
 */
const annotationDecoField = StateField.define<DecorationSet>({
  create() { return Decoration.none; },
  update(decos, tr) {
    // Novas anotações do backend → reconstruir do zero
    for (const effect of tr.effects) {
      if (effect.is(setAnnotationsEffect)) {
        return buildAnnotationDecorations(tr.state.doc, effect.value);
      }
    }
    // Documento mudou → mapear posições existentes pelas mudanças
    if (tr.docChanged) {
      return decos.map(tr.changes);
    }
    return decos;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export default function Editor({ content, onChange, onSave, onAnnotate, onAnnotationHover, annotations = [], scrollToPos, fontSize = DEFAULTS.fontSize, fontFamily = DEFAULTS.fontFamily, syntaxColors, annotationColor = DEFAULTS.annotationColor, collabMode = false, collabExtensions, showCollabCursors = true, onPositionsChanged }: EditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onSaveRef = useRef(onSave);
  const onAnnotateRef = useRef(onAnnotate);
  const onAnnotationHoverRef = useRef(onAnnotationHover);
  const onPositionsChangedRef = useRef(onPositionsChanged);
  const annotationsRef = useRef(annotations);

  onChangeRef.current = onChange;
  onSaveRef.current = onSave;
  onAnnotateRef.current = onAnnotate;
  onAnnotationHoverRef.current = onAnnotationHover;
  onPositionsChangedRef.current = onPositionsChanged;
  annotationsRef.current = annotations;

  const colors = syntaxColors || DEFAULTS.syntaxColors;

  const saveKeymap = useCallback(() => {
    return keymap.of([
      { key: "Mod-s", run: () => { onSaveRef.current(); return true; } },
      { key: "Mod-Enter", run: () => { onSaveRef.current(); return true; } },
    ]);
  }, []);

  // Recria editor quando collabExtensions mudam (collab on/off ou troca de arquivo)
  useEffect(() => {
    if (!containerRef.current) return;

    // Em collab mode: yCollab + yUndoManagerKeymap substitui history + historyKeymap
    // Em single mode: history + historyKeymap normal
    const historyOrCollab = collabExtensions && collabExtensions.length > 0
      ? collabExtensions
      : [history(), keymap.of(historyKeymap)];

    // Timer para debounce do sync de posições ao backend
    let positionTimer: ReturnType<typeof setTimeout> | null = null;

    const state = EditorState.create({
      doc: collabMode ? "" : content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        ...historyOrCollab,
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
        annotationDecoField,
        annotationThemeCompartment.of(annotationTheme(annotationColor)),
        collabCursorsCompartment.of(collabCursorVisibility(showCollabCursors)),
        keymap.of([...defaultKeymap, ...searchKeymap, indentWithTab]),
        saveKeymap(),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());

            // Debounced: sync posições mapeadas das anotações para o backend
            if (positionTimer) clearTimeout(positionTimer);
            positionTimer = setTimeout(() => {
              const v = viewRef.current;
              if (!v) return;
              const decos = v.state.field(annotationDecoField, false);
              if (!decos) return;
              const mapped: Array<{ id: string; charFrom: number; charTo: number }> = [];
              const iter = decos.iter();
              while (iter.value) {
                const id = iter.value.spec?.attributes?.["data-annotation-id"];
                if (id) mapped.push({ id, charFrom: iter.from, charTo: iter.to });
                iter.next();
              }
              if (mapped.length > 0) {
                onPositionsChangedRef.current?.(mapped);
              }
            }, 3000);
          }
        }),
        EditorView.lineWrapping,
        EditorView.theme({
          "&": { height: "100%" },
          ".cm-scroller": { overflow: "auto" },
        }),
      ],
    });

    const view = new EditorView({ state, parent: containerRef.current });
    viewRef.current = view;
    return () => {
      if (positionTimer) clearTimeout(positionTimer);
      view.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collabExtensions]);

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
      align-items: center; gap: 4px;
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

  // toggle visibilidade de cursores remotos
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: collabCursorsCompartment.reconfigure(collabCursorVisibility(showCollabCursors)) });
  }, [showCollabCursors]);

  // atualizar anotações — dispara effect para o StateField reconstruir decorações
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setAnnotationsEffect.of(annotations) });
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

  // atualizar conteúdo via diff-based dispatch (preserva cursor + undo history)
  // Em collab mode, Y.Doc é source of truth — pular sync via React state
  useEffect(() => {
    if (collabMode) return;
    const view = viewRef.current;
    if (!view) return;
    const currentContent = view.state.doc.toString();
    if (currentContent !== content) {
      const changes = computeChanges(currentContent, content);
      if (changes.length > 0) {
        view.dispatch({ changes });
      }
    }
  }, [content, collabMode]);

  return <div ref={containerRef} className={styles.container} />;
}
