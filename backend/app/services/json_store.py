"""Helper DRY para persistência JSON — fonte única para load/save."""

import json
from pathlib import Path


def load_json(path: Path, default=None):
    """Carrega JSON de um arquivo. Retorna default se não existe ou é inválido."""
    if default is None:
        default = {}
    if not path.exists():
        return default if not callable(default) else default()
    try:
        data = json.loads(path.read_text())
        return data
    except (json.JSONDecodeError, OSError):
        return default if not callable(default) else default()


def save_json(path: Path, data) -> None:
    """Salva dados como JSON. Cria diretórios pai se necessário."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2))
