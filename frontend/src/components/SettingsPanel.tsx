"use client";

import { X, RotateCcw, FolderOpen } from "lucide-react";
import type { Preferences, CompileMode, SyntaxColors, EditorTheme } from "@/types";
import styles from "./SettingsPanel.module.css";

interface SettingsPanelProps {
  prefs: Preferences;
  onUpdatePref: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  onUpdateSyntaxColor: (token: keyof SyntaxColors, color: string) => void;
  onUpdateThemeColor: (token: keyof EditorTheme, color: string) => void;
  onResetDefaults: () => void;
  onBrowseDefaultWorkspace: () => void;
  onClose: () => void;
}

const COMPILE_MODES: { value: CompileMode; label: string; desc: string }[] = [
  { value: "manual", label: "manual", desc: "compilar apenas com Ctrl+Enter" },
  { value: "on-save", label: "ao salvar", desc: "compilar ao salvar (Ctrl+S)" },
  { value: "auto", label: "automático", desc: "compilar após parar de digitar" },
];

const SYNTAX_LABELS: Record<keyof SyntaxColors, string> = {
  command: "comandos (\\usepackage, \\textbf)",
  bold: "negrito (\\textbf)",
  italic: "itálico (\\textit)",
  heading: "títulos (\\section)",
  comment: "comentários (%)",
  math: "modo math ($...$)",
  bracket: "chaves e colchetes",
  environment: "environments (\\begin)",
  string: "strings",
  number: "números",
};

const THEME_LABELS: Record<keyof EditorTheme, string> = {
  background: "fundo principal",
  foreground: "texto principal",
  accent: "cor de destaque",
  sidebar: "fundo sidebar",
  border: "bordas",
};

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className={styles.colorRow}>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={styles.colorInput}
      />
      <span className={styles.colorLabel}>{label}</span>
      <span className={styles.colorHex}>{value}</span>
    </div>
  );
}

export default function SettingsPanel({
  prefs,
  onUpdatePref,
  onUpdateSyntaxColor,
  onUpdateThemeColor,
  onResetDefaults,
  onBrowseDefaultWorkspace,
  onClose,
}: SettingsPanelProps) {
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <span>configurações</span>
          <div style={{ display: "flex", gap: "8px" }}>
            <button className={styles.closeBtn} onClick={onResetDefaults} title="restaurar padrões">
              <RotateCcw size={14} />
            </button>
            <button className={styles.closeBtn} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={styles.content}>
          {/* geral */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>geral</h3>
            <div className={styles.field}>
              <label className={styles.label}>nome do usuário</label>
              <input
                type="text"
                value={prefs.userName}
                onChange={(e) => onUpdatePref("userName", e.target.value)}
                placeholder="seu nome"
                className={styles.textInput}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>pasta padrão de projetos</label>
              <div className={styles.browseRow}>
                <span className={styles.pathDisplay}>
                  {prefs.defaultWorkspace || "nenhuma pasta selecionada"}
                </span>
                <button className={styles.browseBtn} onClick={onBrowseDefaultWorkspace}>
                  <FolderOpen size={14} />
                  selecionar
                </button>
              </div>
            </div>
          </div>

          {/* compilação */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>compilação</h3>
            <div className={styles.field}>
              <div className={styles.radioGroup}>
                {COMPILE_MODES.map((mode) => (
                  <label key={mode.value} className={styles.radio}>
                    <input
                      type="radio"
                      name="compileMode"
                      value={mode.value}
                      checked={prefs.compileMode === mode.value}
                      onChange={() => onUpdatePref("compileMode", mode.value)}
                    />
                    <div>
                      <span className={styles.radioLabel}>{mode.label}</span>
                      <span className={styles.radioDesc}>{mode.desc}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {prefs.compileMode === "auto" && (
              <div className={styles.field}>
                <label className={styles.label}>delay: {prefs.autoCompileDelay}ms</label>
                <input
                  type="range"
                  min={500}
                  max={5000}
                  step={250}
                  value={prefs.autoCompileDelay}
                  onChange={(e) => onUpdatePref("autoCompileDelay", Number(e.target.value))}
                  className={styles.range}
                />
              </div>
            )}

            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={prefs.compileOnOpen}
                  onChange={(e) => onUpdatePref("compileOnOpen", e.target.checked)}
                />
                compilar ao abrir arquivo .tex
              </label>
            </div>
          </div>

          {/* editor */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>editor</h3>
            <div className={styles.field}>
              <label className={styles.label}>tamanho: {prefs.fontSize}px</label>
              <input
                type="range"
                min={10}
                max={24}
                step={1}
                value={prefs.fontSize}
                onChange={(e) => onUpdatePref("fontSize", Number(e.target.value))}
                className={styles.range}
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>fonte</label>
              <select
                value={prefs.fontFamily}
                onChange={(e) => onUpdatePref("fontFamily", e.target.value)}
                className={styles.textInput}
              >
                <option value="JetBrains Mono">JetBrains Mono</option>
                <option value="Fira Code">Fira Code</option>
                <option value="Cascadia Code">Cascadia Code</option>
                <option value="Source Code Pro">Source Code Pro</option>
                <option value="IBM Plex Mono">IBM Plex Mono</option>
                <option value="Inconsolata">Inconsolata</option>
                <option value="Ubuntu Mono">Ubuntu Mono</option>
                <option value="Courier New">Courier New</option>
                <option value="monospace">monospace (sistema)</option>
              </select>
            </div>
          </div>

          {/* anotações */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>anotações</h3>
            <ColorInput
              label="cor do highlight"
              value={prefs.annotationColor}
              onChange={(color) => onUpdatePref("annotationColor", color)}
            />
            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={prefs.showAnnotationOnHover}
                  onChange={(e) => onUpdatePref("showAnnotationOnHover", e.target.checked)}
                />
                mostrar tooltip ao passar o mouse
              </label>
            </div>
          </div>

          {/* notificações */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>notificações</h3>
            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={prefs.showNotifications}
                  onChange={(e) => onUpdatePref("showNotifications", e.target.checked)}
                />
                mostrar notificações (toasts)
              </label>
            </div>
          </div>

          {/* colaboração */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>colaboração</h3>
            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={prefs.showCollabCursors}
                  onChange={(e) => onUpdatePref("showCollabCursors", e.target.checked)}
                />
                mostrar cursores de outros usuários
              </label>
            </div>
          </div>

          {/* cores de sintaxe */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>cores de sintaxe</h3>
            {(Object.keys(SYNTAX_LABELS) as Array<keyof SyntaxColors>).map((token) => (
              <ColorInput
                key={token}
                label={SYNTAX_LABELS[token]}
                value={prefs.syntaxColors[token]}
                onChange={(color) => onUpdateSyntaxColor(token, color)}
              />
            ))}
          </div>

          {/* tema da interface */}
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>tema da interface</h3>
            {(Object.keys(THEME_LABELS) as Array<keyof EditorTheme>).map((token) => (
              <ColorInput
                key={token}
                label={THEME_LABELS[token]}
                value={prefs.editorTheme[token]}
                onChange={(color) => onUpdateThemeColor(token, color)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
