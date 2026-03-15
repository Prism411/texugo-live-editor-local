from pathlib import Path
from datetime import datetime, timezone

from app.services.json_store import load_json, save_json

DATA_FILE = Path.home() / ".texugo" / "recent.json"
MAX_RECENT = 20


def get_recent() -> list[dict]:
    return load_json(DATA_FILE, default=list)


def add_recent(path: str) -> None:
    projects = [p for p in get_recent() if p["path"] != path]
    projects.insert(0, {
        "path": path,
        "name": Path(path).name,
        "last_opened": datetime.now(timezone.utc).isoformat(),
    })
    save_json(DATA_FILE, projects[:MAX_RECENT])


def remove_recent(path: str) -> None:
    save_json(DATA_FILE, [p for p in get_recent() if p["path"] != path])
