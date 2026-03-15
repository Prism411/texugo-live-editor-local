import json
import hashlib
import platform
import getpass
import uuid
from pathlib import Path
from datetime import datetime, timezone

from app import config


def _annotations_dir() -> Path:
    return config.WORKSPACE_DIR / ".texugo"


def _annotations_file() -> Path:
    return _annotations_dir() / "annotations.json"


def _users_file() -> Path:
    return _annotations_dir() / "users.json"


def _machine_hash() -> str:
    """Gera um hash único baseado no hostname + mac address."""
    raw = f"{platform.node()}-{uuid.getnode()}"
    return hashlib.sha256(raw.encode()).hexdigest()[:12]


def _ensure_dir() -> None:
    _annotations_dir().mkdir(parents=True, exist_ok=True)


# --- users ---

def get_or_create_user(display_name: str | None = None) -> dict:
    """Identifica o usuário atual pelo hash da máquina."""
    machine_id = _machine_hash()
    users = _load_users()

    if machine_id in users:
        if display_name and users[machine_id]["name"] != display_name:
            users[machine_id]["name"] = display_name
            _save_users(users)
        return users[machine_id]

    user = {
        "id": machine_id,
        "name": display_name or getpass.getuser(),
        "hostname": platform.node(),
        "created": datetime.now(timezone.utc).isoformat(),
    }
    users[machine_id] = user
    _save_users(users)
    return user


def _load_users() -> dict:
    f = _users_file()
    if not f.exists():
        return {}
    try:
        return json.loads(f.read_text())
    except (json.JSONDecodeError, OSError):
        return {}


def _save_users(users: dict) -> None:
    _ensure_dir()
    _users_file().write_text(json.dumps(users, indent=2))


def list_users() -> list[dict]:
    return list(_load_users().values())


# --- annotations ---

def _load_annotations() -> list[dict]:
    f = _annotations_file()
    if not f.exists():
        return []
    try:
        return json.loads(f.read_text())
    except (json.JSONDecodeError, OSError):
        return []


def _save_annotations(annotations: list[dict]) -> None:
    _ensure_dir()
    _annotations_file().write_text(json.dumps(annotations, indent=2))


def get_annotations(file_path: str | None = None) -> list[dict]:
    annotations = _load_annotations()
    if file_path:
        annotations = [a for a in annotations if a.get("file") == file_path]
    return [_enrich_annotation(a) for a in annotations]


def _resolve_author_name(user_id: str) -> str:
    """Fonte única de verdade para o nome: preferences > users > fallback."""
    from app.services.preferences import load_preferences
    prefs = load_preferences()
    if prefs.get("userName"):
        return prefs["userName"]
    users = _load_users()
    user = users.get(user_id)
    if user:
        return user["name"]
    return "desconhecido"


def _enrich_annotation(ann: dict) -> dict:
    """Resolve o nome do autor em runtime a partir da fonte única."""
    author_id = ann.get("author_id") or ann.get("author", {}).get("id", "")
    ann["author"] = {"id": author_id, "name": _resolve_author_name(author_id)}
    return ann


def add_annotation(file_path: str, line: int | None, text: str, user_id: str,
                   line_end: int | None = None, char_from: int | None = None,
                   char_to: int | None = None, selected_text: str | None = None) -> dict:
    annotations = _load_annotations()

    annotation = {
        "id": hashlib.sha256(f"{file_path}{line}{text}{datetime.now().isoformat()}".encode()).hexdigest()[:10],
        "file": file_path,
        "line": line,
        "line_end": line_end,
        "char_from": char_from,
        "char_to": char_to,
        "text": text,
        "selected_text": selected_text,
        "author_id": user_id,
        "created": datetime.now(timezone.utc).isoformat(),
        "parent_id": None,
        "resolved": False,
    }
    annotations.append(annotation)
    _save_annotations(annotations)
    return _enrich_annotation(annotation)


def add_reply(parent_id: str, text: str, user_id: str) -> dict | None:
    annotations = _load_annotations()

    parent = next((a for a in annotations if a["id"] == parent_id), None)
    if not parent:
        return None

    reply = {
        "id": hashlib.sha256(f"{parent_id}{text}{datetime.now().isoformat()}".encode()).hexdigest()[:10],
        "file": parent["file"],
        "line": parent.get("line"),
        "line_end": parent.get("line_end"),
        "char_from": parent.get("char_from"),
        "char_to": parent.get("char_to"),
        "text": text,
        "selected_text": None,
        "parent_id": parent_id,
        "author_id": user_id,
        "created": datetime.now(timezone.utc).isoformat(),
        "resolved": False,
    }
    annotations.append(reply)
    _save_annotations(annotations)
    return _enrich_annotation(reply)


def resolve_annotation(annotation_id: str) -> bool:
    annotations = _load_annotations()
    for a in annotations:
        if a["id"] == annotation_id:
            a["resolved"] = True
            _save_annotations(annotations)
            return True
    return False


def delete_annotation(annotation_id: str) -> bool:
    annotations = _load_annotations()
    new = [a for a in annotations if a["id"] != annotation_id]
    if len(new) == len(annotations):
        return False
    _save_annotations(new)
    return True
