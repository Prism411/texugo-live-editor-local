import os
import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app import config
from app.services import recent_projects

router = APIRouter()

HOST_ROOT = Path(os.getenv("HOST_ROOT", ""))
_USE_HOST_ROOT = HOST_ROOT != Path("") and HOST_ROOT.exists()

DEFAULT_BROWSE = HOST_ROOT if _USE_HOST_ROOT else Path.home()


def to_container_path(host_path: str) -> Path:
    """Convert host-visible path to container path (e.g. /dados → /host-root/dados)."""
    if not _USE_HOST_ROOT:
        return Path(host_path)
    return HOST_ROOT / host_path.lstrip("/")


def to_host_path(container_path: Path) -> str:
    """Convert container path to host-visible path (e.g. /host-root/dados → /dados)."""
    if not _USE_HOST_ROOT:
        return str(container_path)
    s = str(container_path)
    prefix = str(HOST_ROOT)
    if s.startswith(prefix):
        result = s[len(prefix):]
        return result or "/"
    return s


class WorkspaceRequest(BaseModel):
    path: str

class CreateDirRequest(BaseModel):
    path: str
    name: str


@router.get("/")
async def get_workspace():
    """Retorna o workspace atual."""
    return {
        "path": to_host_path(config.WORKSPACE_DIR),
        "name": config.WORKSPACE_DIR.name,
    }


@router.put("/")
async def set_workspace(body: WorkspaceRequest):
    """Altera o workspace para um novo diretório."""
    new_path = to_container_path(body.path).resolve()

    if not new_path.exists():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")
    if not new_path.is_dir():
        raise HTTPException(status_code=400, detail="Path não é um diretório")

    from app.services.file_watcher import watcher
    config.WORKSPACE_DIR = new_path
    await watcher.restart(new_path)
    recent_projects.add_recent(to_host_path(new_path))

    return {"path": to_host_path(new_path), "name": new_path.name}


@router.get("/browse")
async def browse_directories(path: str = ""):
    """Lista subdiretórios de um path para navegação."""
    base = to_container_path(path) if path else DEFAULT_BROWSE
    base = base.resolve()

    if not base.exists() or not base.is_dir():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")

    dirs = []
    try:
        for entry in sorted(base.iterdir()):
            if entry.name.startswith("."):
                continue
            if entry.is_dir():
                dirs.append({"name": entry.name, "path": to_host_path(entry)})
    except PermissionError:
        pass

    parent = base.parent
    return {
        "current": to_host_path(base),
        "parent": to_host_path(parent) if parent != base else None,
        "directories": dirs,
    }


@router.post("/mkdir")
async def create_directory(body: CreateDirRequest):
    """Cria um novo diretório dentro do path informado."""
    parent = to_container_path(body.path).resolve()
    if not parent.exists() or not parent.is_dir():
        raise HTTPException(status_code=404, detail="Diretório pai não encontrado")

    new_dir = parent / body.name
    if new_dir.exists():
        raise HTTPException(status_code=409, detail="Diretório já existe")

    try:
        new_dir.mkdir(parents=True)
    except OSError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"path": to_host_path(new_dir), "name": body.name}


@router.delete("/rmdir")
async def remove_directory(body: WorkspaceRequest):
    """Remove um diretório (apenas se vazio ou com confirmação)."""
    target = to_container_path(body.path).resolve()
    if not target.exists() or not target.is_dir():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")

    try:
        shutil.rmtree(str(target))
    except OSError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"deleted": to_host_path(target)}


@router.get("/recent")
async def get_recent():
    """Retorna projetos abertos recentemente."""
    return recent_projects.get_recent()


@router.delete("/recent")
async def remove_from_recent(body: WorkspaceRequest):
    """Remove um projeto da lista de recentes."""
    recent_projects.remove_recent(body.path)
    return {"removed": True}
