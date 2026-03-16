"""WebSocket para notificações de mudanças no filesystem em tempo real.

O frontend conecta aqui e recebe mensagens JSON quando arquivos mudam:
- {"type": "file_changed", "path": "main.tex", "event": "modified", "content": "..."}
- {"type": "tree_changed", "path": "src/", "event": "created"}

Suporta ping/pong para manter a conexão viva e detectar desconexões.
O campo `content` é incluído em file_changed para arquivos <500KB,
evitando round-trip HTTP no frontend.

Também recebe mensagens do frontend:
- {"type": "annotation_changed"} — rebroadcast para outros clientes
"""

import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.file_watcher import watcher

router = APIRouter()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    watcher.add_connection(websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                data = json.loads(raw)
            except (json.JSONDecodeError, TypeError):
                continue

            msg_type = data.get("type")

            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})

            elif msg_type == "annotation_changed":
                # Rebroadcast para outros clientes conectados
                dead = set()
                for ws in watcher._connections:
                    if ws is websocket:
                        continue
                    try:
                        await ws.send_json({"type": "annotation_changed"})
                    except Exception:
                        dead.add(ws)
                watcher._connections -= dead

    except WebSocketDisconnect:
        watcher.remove_connection(websocket)
