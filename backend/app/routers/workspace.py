from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

import os

from app import config
from app.services import recent_projects

router = APIRouter()

HOST_HOME = Path(os.getenv("HOST_HOME", "/host-home"))
DEFAULT_BROWSE = HOST_HOME if HOST_HOME.exists() else Path.home()


import shutil

class WorkspaceRequest(BaseModel):
    path: str

class CreateDirRequest(BaseModel):
    path: str
    name: str


@router.get("/")
async def get_workspace():
    """Retorna o workspace atual."""
    return {
        "path": str(config.WORKSPACE_DIR),
        "name": config.WORKSPACE_DIR.name,
    }


@router.put("/")
async def set_workspace(body: WorkspaceRequest):
    """Altera o workspace para um novo diretório."""
    new_path = Path(body.path).resolve()

    if not new_path.exists():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")
    if not new_path.is_dir():
        raise HTTPException(status_code=400, detail="Path não é um diretório")

    from app.services.file_watcher import watcher
    config.WORKSPACE_DIR = new_path
    await watcher.restart(new_path)
    recent_projects.add_recent(str(new_path))

    return {"path": str(new_path), "name": new_path.name}


@router.get("/browse")
async def browse_directories(path: str = ""):
    """Lista subdiretórios de um path para navegação."""
    base = Path(path) if path else DEFAULT_BROWSE
    base = base.resolve()

    if not base.exists() or not base.is_dir():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")

    dirs = []
    try:
        for entry in sorted(base.iterdir()):
            if entry.name.startswith("."):
                continue
            if entry.is_dir():
                dirs.append({"name": entry.name, "path": str(entry)})
    except PermissionError:
        pass

    return {
        "current": str(base),
        "parent": str(base.parent) if base.parent != base else None,
        "directories": dirs,
    }


@router.post("/mkdir")
async def create_directory(body: CreateDirRequest):
    """Cria um novo diretório dentro do path informado."""
    parent = Path(body.path).resolve()
    if not parent.exists() or not parent.is_dir():
        raise HTTPException(status_code=404, detail="Diretório pai não encontrado")

    new_dir = parent / body.name
    if new_dir.exists():
        raise HTTPException(status_code=409, detail="Diretório já existe")

    try:
        new_dir.mkdir(parents=True)
    except OSError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"path": str(new_dir), "name": body.name}


@router.delete("/rmdir")
async def remove_directory(body: WorkspaceRequest):
    """Remove um diretório (apenas se vazio ou com confirmação)."""
    target = Path(body.path).resolve()
    if not target.exists() or not target.is_dir():
        raise HTTPException(status_code=404, detail="Diretório não encontrado")

    try:
        shutil.rmtree(str(target))
    except OSError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return {"deleted": str(target)}


@router.get("/recent")
async def get_recent():
    """Retorna projetos abertos recentemente."""
    return recent_projects.get_recent()


@router.delete("/recent")
async def remove_from_recent(body: WorkspaceRequest):
    """Remove um projeto da lista de recentes."""
    recent_projects.remove_recent(body.path)
    return {"removed": True}
