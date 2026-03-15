import json
from pathlib import Path
from datetime import datetime, timezone

DATA_FILE = Path.home() / ".texugo" / "recent.json"
MAX_RECENT = 20


def _load() -> list[dict]:
    if not DATA_FILE.exists():
        return []
    try:
        return json.loads(DATA_FILE.read_text())
    except (json.JSONDecodeError, OSError):
        return []


def _save(projects: list[dict]) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    DATA_FILE.write_text(json.dumps(projects, indent=2))


def get_recent() -> list[dict]:
    return _load()


def add_recent(path: str) -> None:
    projects = [p for p in _load() if p["path"] != path]
    projects.insert(0, {
        "path": path,
        "name": Path(path).name,
        "last_opened": datetime.now(timezone.utc).isoformat(),
    })
    _save(projects[:MAX_RECENT])


def remove_recent(path: str) -> None:
    projects = [p for p in _load() if p["path"] != path]
    _save(projects)
