"""Preferências do usuário com persistência em ~/.texugo/preferences.json.

Os DEFAULTS servem como fonte única de verdade para valores iniciais.
O frontend busca esses defaults via GET /api/preferences/defaults
para evitar duplicação de constantes entre backend e frontend.

O deep merge garante que atualizações parciais (ex: mudar só a cor de um token)
não apaguem as outras preferências — cada subkey é preservada individualmente.
"""

from pathlib import Path

from app.services.json_store import load_json, save_json

PREFS_FILE = Path.home() / ".texugo" / "preferences.json"

# Tema padrão: Catppuccin Mocha
DEFAULTS = {
    "defaultWorkspace": "",
    "userName": "",
    "syntaxColors": {
        "command": "#cba6f7",     # mauve — comandos LaTeX (\section, \begin)
        "bold": "#fab387",        # peach — texto em negrito
        "italic": "#f5c2e7",     # pink — texto em itálico
        "heading": "#f38ba8",    # red — títulos/headings
        "comment": "#6c7086",    # overlay0 — comentários (% ...)
        "math": "#94e2d5",       # teal — modo matemático ($...$)
        "bracket": "#9399b2",    # overlay2 — delimitadores ({, }, [, ])
        "environment": "#f9e2af",  # yellow — nomes de ambiente (\begin{figure})
        "string": "#a6e3a1",     # green — strings/literais
        "number": "#fab387",     # peach — números
    },
    "editorTheme": {
        "background": "#1e1e2e",  # base
        "foreground": "#cdd6f4",  # text
        "accent": "#89b4fa",      # blue
        "sidebar": "#181825",     # mantle
        "border": "#45475a",      # surface0
    },
    "compileMode": "on-save",
    "compileOnOpen": True,
    "autoCompileDelay": 2000,
    "fontSize": 14,
    "fontFamily": "JetBrains Mono",
    "annotationColor": "#f9e2af",
    "showAnnotationOnHover": True,
    "showCollabCursors": True,
    "showNotifications": True,
}


def _deep_merge(base: dict, override: dict) -> dict:
    """Merge profundo: override sobrescreve base, mas preserva subkeys de dicts aninhados.

    Exemplo: _deep_merge({"theme": {"bg": "#000", "fg": "#fff"}}, {"theme": {"bg": "#111"}})
    → {"theme": {"bg": "#111", "fg": "#fff"}}  (fg preservado)
    """
    result = {**base}
    for key, value in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = {**result[key], **value}
        else:
            result[key] = value
    return result


def load_preferences() -> dict:
    """Carrega preferências com merge de defaults (garante todas as keys presentes)."""
    stored = load_json(PREFS_FILE, default=dict)
    return _deep_merge(DEFAULTS, stored)


def save_preferences(prefs: dict) -> dict:
    """Atualiza preferências com merge parcial e retorna o resultado completo."""
    current = load_preferences()
    merged = _deep_merge(current, prefs)
    save_json(PREFS_FILE, merged)
    return merged
