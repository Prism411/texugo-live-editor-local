import asyncio
import glob
import os

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app import config

router = APIRouter()


def _setup_claude() -> None:
    """Cria symlink 'claude' em /usr/local/bin apontando para o binário montado."""
    link = "/usr/local/bin/claude"
    if os.path.exists(link):
        return
    versions_dir = "/root/.local/share/claude/versions"
    binaries = [f for f in glob.glob(f"{versions_dir}/*") if os.path.isfile(f) and not os.path.islink(f)]
    if binaries:
        try:
            os.symlink(binaries[0], link)
        except OSError:
            pass


_setup_claude()


def _build_env() -> dict:
    """Constrói environment com paths para claude, git, tectonic."""
    path_parts = [
        "/root/.local/share/claude/versions",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
    ]

    return {
        "TERM": "xterm-256color",
        "HOME": "/root",
        "PATH": ":".join(path_parts),
        "LANG": "C.UTF-8",
        "CLAUDE_CODE_ENTRYPOINT": "terminal",
    }


@router.websocket("/ws/terminal")
async def terminal_websocket(websocket: WebSocket):
    """Terminal interativo via WebSocket."""
    await websocket.accept()

    env = _build_env()

    process = await asyncio.create_subprocess_exec(
        "/bin/bash", "--norc", "--noprofile", "-i",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
        cwd=str(config.WORKSPACE_DIR),
        env=env,
    )

    async def read_output():
        while True:
            try:
                data = await process.stdout.read(4096)
                if not data:
                    break
                await websocket.send_text(data.decode("utf-8", errors="replace"))
            except Exception:
                break

    output_task = asyncio.create_task(read_output())

    try:
        while True:
            command = await websocket.receive_text()
            if process.stdin:
                process.stdin.write((command + "\n").encode())
                await process.stdin.drain()
    except WebSocketDisconnect:
        pass
    finally:
        output_task.cancel()
        process.kill()
        await process.wait()
