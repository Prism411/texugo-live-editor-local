"""Utilidades de segurança para validação de caminhos.

CRÍTICO: toda operação de arquivo deve passar por resolve_workspace_path()
antes de acessar o filesystem. Isso impede ataques de path traversal
(ex: "../../etc/passwd") que tentam escapar do workspace.
"""

from pathlib import Path

from app import config


def resolve_workspace_path(relative_path: str) -> Path:
    """Resolve caminho relativo dentro do workspace.

    Levanta ValueError se o caminho resolvido escapa do WORKSPACE_DIR.
    """
    resolved = (config.WORKSPACE_DIR / relative_path).resolve()
    if not str(resolved).startswith(str(config.WORKSPACE_DIR.resolve())):
        raise ValueError("Path traversal not allowed")
    return resolved


def ensure_suffix(path: Path, suffix: str) -> None:
    """Valida extensão do arquivo. Levanta ValueError se diferente da esperada."""
    if path.suffix != suffix:
        raise ValueError(f"Expected {suffix} file, got {path.suffix}")
