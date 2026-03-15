"""Wrapper assíncrono para operações Git via subprocess.

Executa comandos git como processos filhos, parseando a saída para consumo pela API.
Usa `git -c safe.directory=*` para permitir operação em qualquer diretório montado
(necessário em Docker onde o workspace pode estar em /workspace).
"""

import asyncio
from pathlib import Path

from app import config


async def _run_git(*args: str, cwd: Path | None = None) -> dict:
    """Executa `git [args]` e retorna {success, stdout, stderr, return_code}."""
    work_dir = str(cwd or config.WORKSPACE_DIR)
    process = await asyncio.create_subprocess_exec(
        "git", "-c", "safe.directory=*", *args,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=work_dir,
    )
    stdout, stderr = await process.communicate()
    return {
        "success": process.returncode == 0,
        "stdout": stdout.decode("utf-8", errors="replace").strip(),
        "stderr": stderr.decode("utf-8", errors="replace").strip(),
        "return_code": process.returncode,
    }


async def get_status() -> dict:
    """Status completo: branch, arquivos modificados, commits recentes, remotes."""
    check = await _run_git("rev-parse", "--is-inside-work-tree")
    if not check["success"]:
        return {"is_repo": False}

    # Detectar root do repo (pode ser um diretório pai do workspace)
    toplevel = await _run_git("rev-parse", "--show-toplevel")
    repo_root = toplevel["stdout"] if toplevel["success"] else str(config.WORKSPACE_DIR)

    branch = await _run_git("branch", "--show-current")
    status = await _run_git("status", "--porcelain")
    log = await _run_git("log", "--oneline", "-10")
    remote = await _run_git("remote", "-v")

    files = []
    for line in status["stdout"].splitlines():
        if len(line) >= 3:
            files.append({"status": line[:2].strip(), "file": line[3:]})

    workspace_str = str(config.WORKSPACE_DIR)
    is_subdir = repo_root != workspace_str

    return {
        "is_repo": True,
        "repo_root": repo_root,
        "is_subdir": is_subdir,
        "branch": branch["stdout"],
        "changed_files": files,
        "recent_commits": log["stdout"].splitlines() if log["stdout"] else [],
        "has_remote": bool(remote["stdout"]),
    }


async def init_repo() -> dict:
    """Inicializa repo git. Recusa se já existe um repo (evita repos aninhados)."""
    check = await _run_git("rev-parse", "--is-inside-work-tree")
    if check["success"]:
        toplevel = await _run_git("rev-parse", "--show-toplevel")
        root = toplevel["stdout"] if toplevel["success"] else ""
        return {
            "success": False,
            "stdout": "",
            "stderr": f"já existe um repositório git em {root}. use o repo existente em vez de criar um aninhado.",
            "return_code": 1,
        }
    return await _run_git("init")


async def add_files(paths: list[str]) -> dict:
    """git add: sem paths faz add -A (tudo), com paths adiciona apenas os especificados."""
    if not paths:
        return await _run_git("add", "-A")
    return await _run_git("add", *paths)


async def commit(message: str) -> dict:
    return await _run_git("commit", "-m", message)


async def push(remote: str = "origin", branch: str = "") -> dict:
    if branch:
        return await _run_git("push", remote, branch)
    return await _run_git("push")


async def pull(remote: str = "origin", branch: str = "") -> dict:
    if branch:
        return await _run_git("pull", remote, branch)
    return await _run_git("pull")


async def get_log(count: int = 20) -> dict:
    """Histórico de commits parseado em [{hash, message}]."""
    result = await _run_git("log", "--oneline", f"-{count}", "--decorate")
    commits = []
    for line in result["stdout"].splitlines():
        if line:
            parts = line.split(" ", 1)
            commits.append({"hash": parts[0], "message": parts[1] if len(parts) > 1 else ""})
    return {"commits": commits}


async def get_diff(file: str | None = None) -> dict:
    if file:
        return await _run_git("diff", "--", file)
    return await _run_git("diff")


async def get_branches() -> dict:
    """Lista branches locais e remotas. Marca a branch atual."""
    result = await _run_git("branch", "-a")
    branches = []
    current = ""
    for line in result["stdout"].splitlines():
        name = line.strip()
        if name.startswith("* "):
            name = name[2:]
            current = name
        branches.append(name)
    return {"branches": branches, "current": current}


async def checkout(branch: str) -> dict:
    return await _run_git("checkout", branch)


async def create_branch(name: str) -> dict:
    return await _run_git("checkout", "-b", name)


async def stash(action: str = "push") -> dict:
    return await _run_git("stash", action)


async def remote_add(name: str, url: str) -> dict:
    return await _run_git("remote", "add", name, url)


async def get_remotes() -> dict:
    """Lista remotes configurados (deduplica fetch/push do mesmo remote)."""
    result = await _run_git("remote", "-v")
    remotes = []
    seen = set()
    for line in result["stdout"].splitlines():
        parts = line.split()
        if len(parts) >= 2 and parts[0] not in seen:
            remotes.append({"name": parts[0], "url": parts[1]})
            seen.add(parts[0])
    return {"remotes": remotes}
