from pathlib import Path

from app.services.json_store import load_json, save_json

PREFS_FILE = Path.home() / ".texugo" / "preferences.json"

DEFAULTS = {
    "defaultWorkspace": "",
    "userName": "",
    "syntaxColors": {
        "command": "#cba6f7",
        "bold": "#fab387",
        "italic": "#f5c2e7",
        "heading": "#f38ba8",
        "comment": "#6c7086",
        "math": "#94e2d5",
        "bracket": "#9399b2",
        "environment": "#f9e2af",
        "string": "#a6e3a1",
        "number": "#fab387",
    },
    "editorTheme": {
        "background": "#1e1e2e",
        "foreground": "#cdd6f4",
        "accent": "#89b4fa",
        "sidebar": "#181825",
        "border": "#45475a",
    },
    "compileMode": "on-save",
    "compileOnOpen": True,
    "autoCompileDelay": 2000,
    "fontSize": 14,
    "fontFamily": "JetBrains Mono",
    "annotationColor": "#f9e2af",
    "showAnnotationOnHover": True,
}


def _deep_merge(base: dict, override: dict) -> dict:
    """Merge profundo — override sobrescreve base, preservando subkeys."""
    result = {**base}
    for key, value in override.items():
        if key in result and isinstance(result[key], dict) and isinstance(value, dict):
            result[key] = {**result[key], **value}
        else:
            result[key] = value
    return result


def load_preferences() -> dict:
    stored = load_json(PREFS_FILE, default=dict)
    return _deep_merge(DEFAULTS, stored)


def save_preferences(prefs: dict) -> dict:
    current = load_preferences()
    merged = _deep_merge(current, prefs)
    save_json(PREFS_FILE, merged)
    return merged
