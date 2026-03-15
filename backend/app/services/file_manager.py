import os
from pathlib import Path

WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", "/workspace"))


def get_file_tree(base: Path | None = None) -> list[dict]:
    root = base or WORKSPACE_DIR
    tree = []
    try:
        for entry in sorted(root.iterdir()):
            if entry.name.startswith("."):
                continue
            node: dict = {"name": entry.name, "path": str(entry.relative_to(WORKSPACE_DIR))}
            if entry.is_dir():
                node["type"] = "directory"
                node["children"] = get_file_tree(entry)
            else:
                node["type"] = "file"
            tree.append(node)
    except PermissionError:
        pass
    return tree


def read_file(relative_path: str) -> str:
    file_path = (WORKSPACE_DIR / relative_path).resolve()
    if not str(file_path).startswith(str(WORKSPACE_DIR)):
        raise ValueError("Path traversal not allowed")
    return file_path.read_text(encoding="utf-8", errors="replace")


def write_file(relative_path: str, content: str) -> None:
    file_path = (WORKSPACE_DIR / relative_path).resolve()
    if not str(file_path).startswith(str(WORKSPACE_DIR)):
        raise ValueError("Path traversal not allowed")
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_text(content, encoding="utf-8")
