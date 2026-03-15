import asyncio
import glob
import os

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app import config

router = APIRouter()


def _find_claude_binary() -> str:
    """Encontra o binário do claude code montado via volume."""
    versions_dir = "/root/.local/share/claude/versions"
    binaries = glob.glob(f"{versions_dir}/*")
    if binaries:
        return binaries[0]
    return ""


def _build_env() -> dict:
    """Constrói environment com paths para claude, git, tectonic."""
    claude_bin = _find_claude_binary()
    claude_dir = os.path.dirname(claude_bin) if claude_bin else ""

    path_parts = ["/usr/local/bin", "/usr/bin", "/bin"]
    if claude_dir:
        path_parts.insert(0, claude_dir)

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
