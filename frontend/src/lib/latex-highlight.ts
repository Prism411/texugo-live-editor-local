import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";

const latexHighlightStyle = HighlightStyle.define([
  // comandos (\textbf, \usepackage, etc) — catppuccin mauve
  { tag: t.keyword, color: "#cba6f7" },

  // \textbf conteúdo — bold + peach
  { tag: t.strong, fontWeight: "bold", color: "#fab387" },

  // \textit, \emph conteúdo — italic + pink
  { tag: t.emphasis, fontStyle: "italic", color: "#f5c2e7" },

  // headings (\section, \title) — bold + red
  { tag: t.heading, fontWeight: "bold", color: "#f38ba8" },

  // comentários (%) — dimmed italic
  { tag: t.comment, color: "#6c7086", fontStyle: "italic" },

  // math mode ($...$) — teal
  { tag: t.processingInstruction, color: "#94e2d5" },

  // chaves {} [] — overlay
  { tag: t.bracket, color: "#9399b2" },
  { tag: t.paren, color: "#9399b2" },
  { tag: t.squareBracket, color: "#9399b2" },
  { tag: t.brace, color: "#bac2de" },

  // nomes de environments — yellow
  { tag: t.className, color: "#f9e2af" },

  // \documentclass — blue bold
  { tag: t.definitionKeyword, color: "#89b4fa", fontWeight: "bold" },

  // variáveis math
  { tag: t.variableName, color: "#f2cdcd" },

  // números
  { tag: t.number, color: "#fab387" },

  // operadores (~, &)
  { tag: t.operator, color: "#89dceb" },

  // strings
  { tag: t.string, color: "#a6e3a1" },

  // \label, \ref — blue
  { tag: t.labelName, color: "#74c7ec" },

  // \cite — lavender
  { tag: t.quote, color: "#b4befe" },
]);

export const latexHighlight = syntaxHighlighting(latexHighlightStyle);
