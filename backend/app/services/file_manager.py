"""Operações de leitura/escrita de arquivos no workspace.

Todas as operações passam por resolve_workspace_path() que garante
que o caminho está dentro do workspace (proteção contra path traversal).
"""

from pathlib import Path

from app import config
from app.services.path_utils import resolve_workspace_path


def get_file_tree(base: Path | None = None) -> list[dict]:
    """Gera árvore recursiva de arquivos, excluindo dotfiles (.git, .texugo, etc)."""
    root = base or config.WORKSPACE_DIR
    tree = []
    try:
        for entry in sorted(root.iterdir()):
            if entry.name.startswith("."):
                continue
            node: dict = {"name": entry.name, "path": str(entry.relative_to(config.WORKSPACE_DIR))}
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
    """Lê conteúdo UTF-8 de um arquivo. Levanta FileNotFoundError/ValueError."""
    file_path = resolve_workspace_path(relative_path)
    return file_path.read_text(encoding="utf-8", errors="replace")


def write_file(relative_path: str, content: str) -> None:
    """Escreve conteúdo em arquivo, criando diretórios pai se necessário.

    Marca o arquivo como self-write no watcher para que a notificação
    de mudança via WebSocket seja suprimida (evita loop editor → watcher → editor).
    """
    from app.services.file_watcher import watcher
    file_path = resolve_workspace_path(relative_path)
    file_path.parent.mkdir(parents=True, exist_ok=True)
    watcher.mark_self_write(str(file_path.resolve()))
    file_path.write_text(content, encoding="utf-8")
