from fastapi import APIRouter
from pydantic import BaseModel

from app.services import git_service

router = APIRouter()


class CommitRequest(BaseModel):
    message: str
    files: list[str] | None = None


class PushPullRequest(BaseModel):
    remote: str = "origin"
    branch: str = ""


class BranchRequest(BaseModel):
    name: str


class StashRequest(BaseModel):
    action: str = "push"


class RemoteAddRequest(BaseModel):
    name: str = "origin"
    url: str


@router.get("/status")
async def status():
    """Status completo do repositório git."""
    return await git_service.get_status()


@router.post("/init")
async def init():
    """Inicializa um repositório git no workspace."""
    return await git_service.init_repo()


@router.post("/add")
async def add(body: CommitRequest | None = None):
    """Adiciona arquivos ao staging."""
    files = body.files if body and body.files else []
    return await git_service.add_files(files)


@router.post("/commit")
async def commit(body: CommitRequest):
    """Cria um commit com a mensagem informada."""
    # add antes de commit
    if body.files:
        await git_service.add_files(body.files)
    else:
        await git_service.add_files([])
    return await git_service.commit(body.message)


@router.post("/push")
async def push(body: PushPullRequest):
    """Push para remote."""
    return await git_service.push(body.remote, body.branch)


@router.post("/pull")
async def pull(body: PushPullRequest):
    """Pull do remote."""
    return await git_service.pull(body.remote, body.branch)


@router.get("/log")
async def log(count: int = 20):
    """Histórico de commits."""
    return await git_service.get_log(count)


@router.get("/diff")
async def diff(file: str | None = None):
    """Diff do workspace ou de um arquivo específico."""
    return await git_service.get_diff(file)


@router.get("/branches")
async def branches():
    """Lista branches."""
    return await git_service.get_branches()


@router.post("/checkout")
async def checkout(body: BranchRequest):
    """Checkout para uma branch."""
    return await git_service.checkout(body.name)


@router.post("/branch")
async def create_branch(body: BranchRequest):
    """Cria nova branch e faz checkout."""
    return await git_service.create_branch(body.name)


@router.post("/stash")
async def stash(body: StashRequest):
    """Stash push/pop."""
    return await git_service.stash(body.action)


@router.post("/remote-add")
async def remote_add(body: RemoteAddRequest):
    """Adiciona um remote ao repositório."""
    return await git_service.remote_add(body.name, body.url)


@router.get("/remotes")
async def remotes():
    """Lista remotes configurados."""
    return await git_service.get_remotes()
