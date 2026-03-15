import hashlib
import platform
import getpass
import uuid
from datetime import datetime, timezone

from app import config
from app.services.json_store import load_json, save_json


def _annotations_file():
    return config.WORKSPACE_DIR / ".texugo" / "annotations.json"


def _users_file():
    return config.WORKSPACE_DIR / ".texugo" / "users.json"


def _machine_hash() -> str:
    return hashlib.sha256(f"{platform.node()}-{uuid.getnode()}".encode()).hexdigest()[:12]


# --- users ---

def get_or_create_user(display_name: str | None = None) -> dict:
    machine_id = _machine_hash()
    users = load_json(_users_file(), default=dict)

    if machine_id in users:
        if display_name and users[machine_id]["name"] != display_name:
            users[machine_id]["name"] = display_name
            save_json(_users_file(), users)
        return users[machine_id]

    user = {
        "id": machine_id,
        "name": display_name or getpass.getuser(),
        "hostname": platform.node(),
        "created": datetime.now(timezone.utc).isoformat(),
    }
    users[machine_id] = user
    save_json(_users_file(), users)
    return user


def list_users() -> list[dict]:
    return list(load_json(_users_file(), default=dict).values())


# --- author resolution (single source of truth: preferences.userName) ---

def _resolve_author_name(user_id: str) -> str:
    from app.services.preferences import load_preferences
    prefs = load_preferences()
    if prefs.get("userName"):
        return prefs["userName"]
    users = load_json(_users_file(), default=dict)
    return users.get(user_id, {}).get("name", "desconhecido")


def _enrich(ann: dict) -> dict:
    author_id = ann.get("author_id") or ann.get("author", {}).get("id", "")
    ann["author"] = {"id": author_id, "name": _resolve_author_name(author_id)}
    return ann


# --- annotations ---

def get_annotations(file_path: str | None = None) -> list[dict]:
    annotations = load_json(_annotations_file(), default=list)
    if file_path:
        annotations = [a for a in annotations if a.get("file") == file_path]
    return [_enrich(a) for a in annotations]


def _save_annotations(annotations: list[dict]) -> None:
    save_json(_annotations_file(), annotations)


def _create_id(*parts) -> str:
    raw = "".join(str(p) for p in parts) + datetime.now().isoformat()
    return hashlib.sha256(raw.encode()).hexdigest()[:10]


def add_annotation(file_path: str, line: int | None, text: str, user_id: str,
                   line_end: int | None = None, char_from: int | None = None,
                   char_to: int | None = None, selected_text: str | None = None) -> dict:
    annotations = load_json(_annotations_file(), default=list)
    annotation = {
        "id": _create_id(file_path, line, text),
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
    return _enrich(annotation)


def add_reply(parent_id: str, text: str, user_id: str) -> dict | None:
    annotations = load_json(_annotations_file(), default=list)
    parent = next((a for a in annotations if a["id"] == parent_id), None)
    if not parent:
        return None

    reply = {
        "id": _create_id(parent_id, text),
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
    return _enrich(reply)


def resolve_annotation(annotation_id: str) -> bool:
    annotations = load_json(_annotations_file(), default=list)
    for a in annotations:
        if a["id"] == annotation_id:
            a["resolved"] = True
            _save_annotations(annotations)
            return True
    return False


def delete_annotation(annotation_id: str) -> bool:
    annotations = load_json(_annotations_file(), default=list)
    filtered = [a for a in annotations if a["id"] != annotation_id]
    if len(filtered) == len(annotations):
        return False
    _save_annotations(filtered)
    return True
