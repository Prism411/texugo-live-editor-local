"""WebSocket para notificações de mudanças no filesystem em tempo real.

O frontend conecta aqui e recebe mensagens JSON quando arquivos mudam:
- {"type": "file_changed", "path": "main.tex", "event": "modified"}
- {"type": "tree_changed", "path": "src/", "event": "created"}

A conexão é mantida aberta (keep-alive) e reconectada automaticamente
pelo frontend com exponential backoff se cair.
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.file_watcher import watcher

router = APIRouter()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    watcher.add_connection(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        watcher.remove_connection(websocket)
