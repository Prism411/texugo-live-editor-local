"""Rastreamento de projetos abertos recentemente.

Persiste em ~/.texugo/recent.json (fora do workspace, global para o usuário).
Mantém no máximo MAX_RECENT entradas, com o mais recente no topo.
"""

from pathlib import Path
from datetime import datetime, timezone

from app.services.json_store import load_json, save_json

DATA_FILE = Path.home() / ".texugo" / "recent.json"
MAX_RECENT = 20


def get_recent() -> list[dict]:
    """Lista projetos recentes ordenados por último acesso (mais recente primeiro)."""
    return load_json(DATA_FILE, default=list)


def add_recent(path: str) -> None:
    """Adiciona/move projeto para o topo. Remove duplicatas pelo path."""
    projects = [p for p in get_recent() if p["path"] != path]
    projects.insert(0, {
        "path": path,
        "name": Path(path).name,
        "last_opened": datetime.now(timezone.utc).isoformat(),
    })
    save_json(DATA_FILE, projects[:MAX_RECENT])


def remove_recent(path: str) -> None:
    """Remove projeto da lista de recentes."""
    save_json(DATA_FILE, [p for p in get_recent() if p["path"] != path])
