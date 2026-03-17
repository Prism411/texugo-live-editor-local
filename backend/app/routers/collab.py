"""Endpoints de colaboração em tempo real via Yjs/CRDT.

- GET /api/collab/info — retorna IP LAN auto-detectado e status
- POST /api/collab/share — gera link/código de convite
- GET /api/collab/join/{token} — resolve token para workspace + arquivo
- WS /ws/collab/{room_name} — protocolo y-websocket binário (pycrdt)
"""

import secrets
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from pydantic import BaseModel

from app import config
from app.services.collab_manager import collab_manager

router = APIRouter()

# --- Share tokens (in-memory, ephemeral) ---

_share_tokens: dict[str, dict] = {}
_TOKEN_TTL = 86400  # 24h


class ShareRequest(BaseModel):
    workspace: str
    file: str | None = None


def _cleanup_tokens():
    now = time.time()
    expired = [t for t, v in _share_tokens.items() if now - v["created"] > _TOKEN_TTL]
    for t in expired:
        del _share_tokens[t]


class _FastAPIChannel:
    """Adapter: FastAPI WebSocket → pycrdt Channel protocol.

    pycrdt.websocket espera Channel com:
    - path: str (nome da room)
    - async recv() -> bytes
    - async send(bytes)
    - async for message in channel (via __aiter__/__anext__)
    """

    def __init__(self, ws: WebSocket, room_name: str):
        self._ws = ws
        self._path = room_name

    @property
    def path(self) -> str:
        return self._path

    def __aiter__(self):
        return self

    async def __anext__(self) -> bytes:
        try:
            return await self._ws.receive_bytes()
        except WebSocketDisconnect:
            raise StopAsyncIteration
        except Exception:
            raise StopAsyncIteration

    async def recv(self) -> bytes:
        return await self._ws.receive_bytes()

    async def send(self, message: bytes) -> None:
        try:
            await self._ws.send_bytes(message)
        except Exception:
            pass


@router.get("/info")
async def collab_info():
    """Retorna informações de colaboração: IP LAN, status, salas ativas."""
    if not config.COLLAB_ENABLED:
        raise HTTPException(status_code=404, detail="Collaboration not enabled")

    rooms_info = {}
    for name in collab_manager.active_rooms:
        rooms_info[name] = collab_manager.get_room_clients(name)

    return {
        "enabled": True,
        "host_ip": config.COLLAB_HOST_IP,
        "active_rooms": rooms_info,
    }


@router.post("/share")
async def create_share(body: ShareRequest):
    """Gera um token de compartilhamento para convidar colaboradores."""
    if not config.COLLAB_ENABLED:
        raise HTTPException(status_code=404, detail="Collaboration not enabled")

    _cleanup_tokens()
    token = secrets.token_urlsafe(6)  # ~8 chars, URL-safe
    _share_tokens[token] = {
        "workspace": body.workspace,
        "file": body.file,
        "created": time.time(),
    }
    return {"token": token}


@router.get("/join/{token}")
async def join_share(token: str):
    """Resolve um token de convite para workspace + arquivo."""
    _cleanup_tokens()
    session = _share_tokens.get(token)
    if not session:
        raise HTTPException(status_code=404, detail="Link expirado ou inválido")
    return {"workspace": session["workspace"], "file": session.get("file")}


@router.post("/save/{file_path:path}")
async def collab_save(file_path: str):
    """Flush Y.Doc para disco (chamado pelo frontend no Ctrl+S)."""
    if not config.COLLAB_ENABLED:
        raise HTTPException(status_code=404, detail="Collaboration not enabled")

    success = await collab_manager.flush_to_disk(file_path)
    if not success:
        raise HTTPException(status_code=404, detail="Room not found or save failed")
    return {"saved": True, "path": file_path}


@router.websocket("/ws/{room_name:path}")
async def collab_websocket(websocket: WebSocket, room_name: str):
    """WebSocket para colaboração em tempo real via protocolo y-websocket.

    O pycrdt.websocket.WebsocketServer gerencia todo o protocolo:
    - Sync (state vector exchange, incremental updates)
    - Awareness (cursors, user info)
    - Broadcast para todos os clientes na mesma room
    """
    if not config.COLLAB_ENABLED or not collab_manager.server:
        await websocket.close(code=4001, reason="Collaboration not enabled")
        return

    await websocket.accept()

    # Garantir que a room tem conteúdo do disco
    await collab_manager.ensure_room(room_name)

    # Criar adapter e delegar para pycrdt WebsocketServer
    channel = _FastAPIChannel(websocket, room_name)
    try:
        await collab_manager.server.serve(channel)
    except Exception as e:
        print(f"[collab] serve error for {room_name}: {e}", flush=True)
