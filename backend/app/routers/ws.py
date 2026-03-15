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
