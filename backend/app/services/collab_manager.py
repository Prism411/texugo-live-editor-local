"""Gerencia colaboração em tempo real via pycrdt WebsocketServer.

Usa pycrdt.websocket.WebsocketServer para gerenciar salas Y.Doc por arquivo.
Cada arquivo editado em collab tem uma sala com Y.Doc contendo Y.Text("content").

Inicializa rooms com conteúdo do disco. Salva automaticamente ao limpar rooms.
"""

import asyncio
from pathlib import Path

from pycrdt import Doc, Text
from pycrdt.websocket import WebsocketServer, YRoom

from app import config
from app.services.path_utils import resolve_workspace_path


class TexugoCollabServer(WebsocketServer):
    """WebsocketServer com inicialização de rooms do disco e save on cleanup."""

    async def delete_room(self, *, name: str | None = None, room: YRoom | None = None) -> None:
        """Salva conteúdo do Y.Doc no disco antes de deletar a room."""
        room_name = name
        if room_name is None and room is not None:
            room_name = self.get_room_name(room)

        target_room = room or (self.rooms.get(room_name) if room_name else None)
        if room_name and target_room:
            try:
                _save_ydoc_to_disk(room_name, target_room.ydoc)
                print(f"[collab] room saved on cleanup: {room_name}", flush=True)
            except Exception as e:
                print(f"[collab] save on cleanup failed for {room_name}: {e}", flush=True)

        await super().delete_room(name=name, room=room)


class CollabManager:
    def __init__(self):
        self.server: TexugoCollabServer | None = None
        self._started = False

    async def start(self):
        """Inicia o WebsocketServer (chamado no lifespan)."""
        self.server = TexugoCollabServer(
            rooms_ready=True,
            auto_clean_rooms=True,
        )
        await self.server.__aenter__()
        self._started = True
        print("[collab] WebsocketServer started", flush=True)

    async def stop(self):
        """Para o WebsocketServer, salvando todas as rooms."""
        if self.server and self._started:
            # Salvar todas as rooms antes de parar
            for name, room in list(self.server.rooms.items()):
                try:
                    _save_ydoc_to_disk(name, room.ydoc)
                except Exception:
                    pass
            await self.server.__aexit__(None, None, None)
            self._started = False
            print("[collab] WebsocketServer stopped", flush=True)

    async def ensure_room(self, room_name: str) -> YRoom:
        """Garante que a room existe e tem conteúdo do disco."""
        if not self.server:
            raise RuntimeError("CollabManager not started")

        is_new = room_name not in self.server.rooms
        room = await self.server.get_room(room_name)

        if is_new:
            # Carregar conteúdo do disco para o Y.Doc
            try:
                file_path = resolve_workspace_path(room_name)
                content = file_path.read_text(encoding="utf-8", errors="replace")
                text = Text(content)
                room.ydoc["content"] = text
                print(f"[collab] room initialized from disk: {room_name} ({len(content)} chars)", flush=True)
            except FileNotFoundError:
                room.ydoc["content"] = Text()
                print(f"[collab] room initialized empty (file not found): {room_name}", flush=True)
            except Exception as e:
                room.ydoc["content"] = Text()
                print(f"[collab] room init error for {room_name}: {e}", flush=True)

        return room

    async def flush_to_disk(self, room_name: str) -> bool:
        """Salva conteúdo da room no disco."""
        if not self.server or room_name not in self.server.rooms:
            return False
        room = self.server.rooms[room_name]
        try:
            _save_ydoc_to_disk(room_name, room.ydoc)
            print(f"[collab] flushed to disk: {room_name}", flush=True)
            return True
        except Exception as e:
            print(f"[collab] flush error for {room_name}: {e}", flush=True)
            return False

    async def apply_external_change(self, rel_path: str, abs_path: str):
        """Aplica mudança externa (vim, git) ao Y.Doc se room existe."""
        if not self.server or rel_path not in self.server.rooms:
            return

        room = self.server.rooms[rel_path]
        try:
            new_content = Path(abs_path).read_text(encoding="utf-8", errors="replace")
            text = room.ydoc.get("content", type=Text)
            current = str(text)
            if current != new_content:
                with room.ydoc.transaction():
                    if len(current) > 0:
                        del text[0:len(current)]
                    text += new_content
                print(f"[collab] external change applied: {rel_path}", flush=True)
        except Exception as e:
            print(f"[collab] external change error: {rel_path}: {e}", flush=True)

    @property
    def active_rooms(self) -> list[str]:
        if not self.server:
            return []
        return list(self.server.rooms.keys())

    def get_room_clients(self, room_name: str) -> int:
        if not self.server or room_name not in self.server.rooms:
            return 0
        return len(self.server.rooms[room_name].clients)


def _save_ydoc_to_disk(room_name: str, ydoc: Doc) -> None:
    """Extrai texto do Y.Doc e escreve no disco."""
    from app.services.file_manager import write_file
    text = ydoc.get("content", type=Text)
    content = str(text)
    write_file(room_name, content)


collab_manager = CollabManager()
