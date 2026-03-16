/**
 * Diff-based text updates para CodeMirror 6.
 *
 * Usa diff-match-patch para computar mudanças mínimas entre duas versões
 * de texto, e converte para ChangeSpec[] que o CodeMirror entende.
 * Isso preserva posição do cursor e undo history ao aplicar external changes.
 */
import DiffMatchPatch from "diff-match-patch";
import type { ChangeSpec } from "@codemirror/state";

const dmp = new DiffMatchPatch();

/**
 * Computa mudanças mínimas entre `oldText` e `newText`.
 * Retorna um array de ChangeSpec que pode ser passado para view.dispatch({ changes }).
 * Retorna array vazio se os textos forem iguais.
 */
export function computeChanges(oldText: string, newText: string): ChangeSpec[] {
  if (oldText === newText) return [];

  const diffs = dmp.diff_main(oldText, newText);
  dmp.diff_cleanupEfficiency(diffs);

  const changes: ChangeSpec[] = [];
  let pos = 0;

  for (const [op, text] of diffs) {
    switch (op) {
      case DiffMatchPatch.DIFF_EQUAL:
        pos += text.length;
        break;
      case DiffMatchPatch.DIFF_DELETE:
        changes.push({ from: pos, to: pos + text.length });
        pos += text.length;
        break;
      case DiffMatchPatch.DIFF_INSERT:
        changes.push({ from: pos, insert: text });
        break;
    }
  }

  return changes;
}
