from pathlib import Path

from app.config import WORKSPACE_DIR


def resolve_workspace_path(relative_path: str) -> Path:
    """Resolve um caminho relativo dentro do workspace com proteção contra path traversal."""
    resolved = (WORKSPACE_DIR / relative_path).resolve()
    if not str(resolved).startswith(str(WORKSPACE_DIR.resolve())):
        raise ValueError("Path traversal not allowed")
    return resolved


def ensure_suffix(path: Path, suffix: str) -> None:
    """Valida que o arquivo tem a extensão esperada."""
    if path.suffix != suffix:
        raise ValueError(f"Expected {suffix} file, got {path.suffix}")
