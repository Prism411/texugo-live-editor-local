"use client";

import { X } from "lucide-react";
import type { Settings, CompileMode } from "@/types";
import styles from "./SettingsPanel.module.css";

interface SettingsPanelProps {
  settings: Settings;
  onUpdate: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onClose: () => void;
}

const COMPILE_MODES: { value: CompileMode; label: string; description: string }[] = [
  { value: "manual", label: "manual", description: "compilar apenas com Ctrl+Enter" },
  { value: "on-save", label: "ao salvar", description: "compilar automaticamente ao salvar (Ctrl+S)" },
  { value: "auto", label: "automático", description: "compilar após parar de digitar" },
];

export default function SettingsPanel({ settings, onUpdate, onClose }: SettingsPanelProps) {
  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <span>configurações</span>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>compilação</h3>

            <div className={styles.field}>
              <label className={styles.label}>modo de compilação</label>
              <div className={styles.radioGroup}>
                {COMPILE_MODES.map((mode) => (
                  <label key={mode.value} className={styles.radio}>
                    <input
                      type="radio"
                      name="compileMode"
                      value={mode.value}
                      checked={settings.compileMode === mode.value}
                      onChange={() => onUpdate("compileMode", mode.value)}
                    />
                    <div>
                      <span className={styles.radioLabel}>{mode.label}</span>
                      <span className={styles.radioDesc}>{mode.description}</span>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {settings.compileMode === "auto" && (
              <div className={styles.field}>
                <label className={styles.label}>
                  delay auto-compilação: {settings.autoCompileDelay}ms
                </label>
                <input
                  type="range"
                  min={500}
                  max={5000}
                  step={250}
                  value={settings.autoCompileDelay}
                  onChange={(e) => onUpdate("autoCompileDelay", Number(e.target.value))}
                  className={styles.range}
                />
              </div>
            )}
          </div>

          <div className={styles.section}>
            <div className={styles.field}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={settings.compileOnOpen}
                  onChange={(e) => onUpdate("compileOnOpen", e.target.checked)}
                />
                compilar ao abrir arquivo .tex
              </label>
              <span className={styles.checkboxDesc}>
                pré-compila automaticamente quando um .tex é aberto
              </span>
            </div>
          </div>

          <div className={styles.section}>
            <h3 className={styles.sectionTitle}>editor</h3>

            <div className={styles.field}>
              <label className={styles.label}>
                tamanho da fonte: {settings.fontSize}px
              </label>
              <input
                type="range"
                min={10}
                max={24}
                step={1}
                value={settings.fontSize}
                onChange={(e) => onUpdate("fontSize", Number(e.target.value))}
                className={styles.range}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
