import asyncio
import os

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app import config

router = APIRouter()


def _build_env() -> dict:
    """Constrói environment para o terminal."""
    return {
        "TERM": "xterm-256color",
        "HOME": "/root",
        "PATH": "/usr/local/bin:/usr/bin:/bin:/root/.local/share/claude/versions",
        "LANG": "C.UTF-8",
        "CLAUDE_CODE_ENTRYPOINT": "terminal",
        "GIT_CONFIG_GLOBAL": "/root/.gitconfig",
    }


@router.websocket("/ws/terminal")
async def terminal_websocket(websocket: WebSocket):
    """Terminal interativo via WebSocket."""
    await websocket.accept()

    process = await asyncio.create_subprocess_exec(
        "/bin/bash", "--norc", "--noprofile", "-i",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.STDOUT,
        cwd=str(config.WORKSPACE_DIR),
        env=_build_env(),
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
