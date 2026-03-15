"""Helper DRY para persistência JSON — fonte única para load/save.

Usa fcntl.flock para garantir atomicidade em leituras/escritas concorrentes.
"""

import fcntl
import json
import tempfile
from pathlib import Path


def _resolve_default(default):
    if default is None:
        return {}
    return default() if callable(default) else default


def load_json(path: Path, default=None):
    """Carrega JSON de um arquivo com lock compartilhado (LOCK_SH)."""
    if not path.exists():
        return _resolve_default(default)
    try:
        with open(path, "r") as f:
            fcntl.flock(f, fcntl.LOCK_SH)
            try:
                return json.load(f)
            finally:
                fcntl.flock(f, fcntl.LOCK_UN)
    except (json.JSONDecodeError, OSError):
        return _resolve_default(default)


def save_json(path: Path, data) -> None:
    """Salva dados como JSON com escrita atômica (write-to-temp + rename)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    content = json.dumps(data, indent=2)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    try:
        with open(fd, "w") as f:
            fcntl.flock(f, fcntl.LOCK_EX)
            f.write(content)
            f.flush()
            fcntl.flock(f, fcntl.LOCK_UN)
        Path(tmp).rename(path)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise
