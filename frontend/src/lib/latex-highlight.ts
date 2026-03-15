/**
 * Mapeamento de syntax highlighting para LaTeX no CodeMirror 6.
 *
 * O parser do codemirror-lang-latex emite tags genéricas do Lezer que precisam
 * ser mapeadas para as cores do tema. O mapeamento é:
 *
 *   keyword            → comandos LaTeX (\section, \begin, \usepackage)
 *   strong/emphasis     → \textbf{} e \textit{}
 *   heading            → títulos de seção
 *   comment            → linhas começando com %
 *   processingInstruction → conteúdo matemático ($...$, \[...\])
 *   className          → nomes de ambiente (\begin{figure} → "figure")
 *   variableName       → variáveis e referências (\ref, \label args)
 *   bracket/paren/brace → delimitadores ({, }, [, ], (, ))
 */

import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import type { Extension } from "@codemirror/state";
import type { SyntaxColors } from "@/types";

export function createLatexHighlight(colors: SyntaxColors): Extension {
  const style = HighlightStyle.define([
    { tag: t.keyword, color: colors.command },
    { tag: t.strong, fontWeight: "bold", color: colors.bold },
    { tag: t.emphasis, fontStyle: "italic", color: colors.italic },
    { tag: t.heading, fontWeight: "bold", color: colors.heading },
    { tag: t.comment, color: colors.comment, fontStyle: "italic" },
    { tag: t.processingInstruction, color: colors.math },
    { tag: t.bracket, color: colors.bracket },
    { tag: t.paren, color: colors.bracket },
    { tag: t.squareBracket, color: colors.bracket },
    { tag: t.brace, color: colors.bracket },
    { tag: t.className, color: colors.environment },
    { tag: t.definitionKeyword, color: colors.command, fontWeight: "bold" },
    { tag: t.variableName, color: colors.math },
    { tag: t.number, color: colors.number },
    { tag: t.operator, color: colors.math },
    { tag: t.string, color: colors.string },
    { tag: t.labelName, color: colors.command },
    { tag: t.quote, color: colors.string },
  ]);
  return syntaxHighlighting(style);
}
