import json
from pathlib import Path

PREFS_DIR = Path.home() / ".texugo"
PREFS_FILE = PREFS_DIR / "preferences.json"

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


def _ensure_dir() -> None:
    PREFS_DIR.mkdir(parents=True, exist_ok=True)


def load_preferences() -> dict:
    if not PREFS_FILE.exists():
        return {**DEFAULTS}
    try:
        stored = json.loads(PREFS_FILE.read_text())
        # merge com defaults para garantir campos novos
        merged = {**DEFAULTS}
        for key in DEFAULTS:
            if key in stored:
                if isinstance(DEFAULTS[key], dict) and isinstance(stored[key], dict):
                    merged[key] = {**DEFAULTS[key], **stored[key]}
                else:
                    merged[key] = stored[key]
        return merged
    except (json.JSONDecodeError, OSError):
        return {**DEFAULTS}


def save_preferences(prefs: dict) -> dict:
    _ensure_dir()
    # merge com defaults para não perder campos
    current = load_preferences()
    for key, value in prefs.items():
        if key in current:
            if isinstance(current[key], dict) and isinstance(value, dict):
                current[key] = {**current[key], **value}
            else:
                current[key] = value
    PREFS_FILE.write_text(json.dumps(current, indent=2))
    return current
