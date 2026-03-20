"""Watcher de filesystem com notificação em tempo real via WebSocket.

Usa Watchdog (observer de filesystem do OS) para detectar mudanças no workspace
e notificar todos os clientes conectados. Implementa três camadas de proteção
contra notificações excessivas:

1. Filtro de extensão: ignora arquivos auxiliares do LaTeX (.aux, .log, .out, etc)
2. Debounce diferenciado: 300ms para edits em .tex/.bib/.md (low-latency sync),
   1500ms para create/delete/move (eventos estruturais)
3. Cooldown (0.5s por arquivo): impede broadcast repetido do mesmo arquivo

O self-write tracking evita que escritas feitas pelo próprio editor (via API)
gerem notificações — sem isso, salvar um arquivo pelo editor causaria
um loop: save → watcher → WebSocket → frontend recarrega → salva de novo.

Quando collab mode (Yjs) está ativo, external changes atualizam o Y.Doc
ao invés de broadcast simples.
"""

import asyncio
import time
from pathlib import Path

from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler

from app import config
from app.services.document_store import doc_store

# Extensões geradas pelo LaTeX durante compilação — não interessam ao editor
IGNORE_EXTENSIONS = {".aux", ".log", ".out", ".toc", ".bbl", ".blg", ".fls",
                     ".fdb_latexmk", ".synctex.gz", ".pdf"}

# Extensões de conteúdo editável — debounce rápido (300ms)
FAST_DEBOUNCE_EXTENSIONS = {".tex", ".bib", ".md", ".txt", ".sty", ".cls"}

# Debounce rápido para edits em arquivos de conteúdo
DEBOUNCE_FAST_MS = 300
# Debounce lento para create/delete/move (eventos estruturais)
DEBOUNCE_SLOW_MS = 1500

# Cooldown entre broadcasts do mesmo arquivo
COOLDOWN_S = 0.5

# Limite de tamanho para incluir conteúdo inline no WS message (500KB)
INLINE_CONTENT_MAX_BYTES = 500 * 1024


class _Handler(FileSystemEventHandler):
    def __init__(self, watcher: "WorkspaceWatcher"):
        self._watcher = watcher

    def _should_ignore(self, path: str) -> bool:
        p = Path(path)
        return any(part.startswith(".") for part in p.parts) or p.suffix in IGNORE_EXTENSIONS

    def on_any_event(self, event):
        if event.is_directory and event.event_type not in ("created", "deleted"):
            return
        src = getattr(event, "src_path", "")
        if self._should_ignore(src):
            return
        if event.event_type in ("modified", "created", "deleted", "moved"):
            self._watcher._schedule_notify(src, event.event_type, event.is_directory)


class WorkspaceWatcher:
    def __init__(self):
        self._observer: Observer | None = None
        self._connections: set = set()
        self._debounce_timers: dict[str, asyncio.TimerHandle] = {}
        # Timestamp da última escrita feita pela API (para suprimir notificação)
        self._self_writes: dict[str, float] = {}
        # Timestamp do último broadcast por arquivo (cooldown)
        self._last_broadcast: dict[str, float] = {}
        self._loop: asyncio.AbstractEventLoop | None = None
        # Referência ao collab_manager (injetada quando collab ativo)
        self._collab_manager = None

    async def start(self, path: Path):
        self._loop = asyncio.get_event_loop()
        self._start_observer(path)
        print(f"[watcher] started on {path}", flush=True)

    def _start_observer(self, path: Path):
        self.stop_sync()
        observer = Observer()
        observer.schedule(_Handler(self), str(path), recursive=True)
        observer.daemon = True
        observer.start()
        self._observer = observer

    def stop_sync(self):
        if self._observer:
            self._observer.stop()
            self._observer.join(timeout=2)
            self._observer = None

    async def stop(self):
        self.stop_sync()

    async def restart(self, path: Path):
        """Reinicia observer para novo workspace (chamado ao trocar de projeto)."""
        self.stop_sync()
        self._start_observer(path)
        print(f"[watcher] restarted on {path}", flush=True)

    def add_connection(self, ws):
        self._connections.add(ws)

    def remove_connection(self, ws):
        self._connections.discard(ws)

    def mark_self_write(self, path: str):
        """Registra que a API fez uma escrita neste arquivo.

        O watcher vai ignorar o próximo evento deste arquivo se ocorrer
        dentro de 2 segundos (janela de tolerância para o FS notificar).
        """
        self._self_writes[path] = time.time()

    def set_collab_manager(self, manager):
        """Injeta referência ao collab_manager para atualizar Y.Doc em external changes."""
        self._collab_manager = manager

    def _get_debounce_ms(self, file_path: str, event_type: str) -> int:
        """Retorna debounce em ms: rápido para edits de conteúdo, lento para estruturais."""
        if event_type in ("created", "deleted", "moved"):
            return DEBOUNCE_SLOW_MS
        suffix = Path(file_path).suffix.lower()
        if suffix in FAST_DEBOUNCE_EXTENSIONS:
            return DEBOUNCE_FAST_MS
        return DEBOUNCE_SLOW_MS

    def _schedule_notify(self, file_path: str, event_type: str, is_dir: bool):
        """Chamado pelo Watchdog (thread separada) — agenda notificação no event loop."""
        if not self._loop:
            return
        resolved = str(Path(file_path).resolve())

        # Suprimir se foi self-write recente (janela de 2s)
        write_time = self._self_writes.get(resolved)
        if write_time and (time.time() - write_time) < 2.0:
            self._self_writes.pop(resolved, None)
            return

        self._loop.call_soon_threadsafe(self._debounce, file_path, event_type, is_dir)

    def _debounce(self, file_path: str, event_type: str, is_dir: bool):
        """Reagenda o broadcast se outro evento chegar antes do timeout."""
        if file_path in self._debounce_timers:
            self._debounce_timers[file_path].cancel()
        debounce_ms = self._get_debounce_ms(file_path, event_type)
        self._debounce_timers[file_path] = self._loop.call_later(
            debounce_ms / 1000,
            lambda: asyncio.ensure_future(self._broadcast(file_path, event_type, is_dir)),
        )

    def _read_inline_content(self, file_path: str) -> str | None:
        """Lê conteúdo do arquivo se < 500KB para enviar inline via WS."""
        try:
            p = Path(file_path)
            if not p.is_file() or p.stat().st_size > INLINE_CONTENT_MAX_BYTES:
                return None
            return p.read_text(encoding="utf-8", errors="replace")
        except Exception:
            return None

    async def _broadcast(self, file_path: str, event_type: str, is_dir: bool):
        """Envia notificação para todos os clientes WebSocket conectados."""
        now = time.time()
        last = self._last_broadcast.get(file_path, 0)
        if now - last < COOLDOWN_S:
            return
        self._last_broadcast[file_path] = now

        try:
            rel_path = str(Path(file_path).relative_to(config.WORKSPACE_DIR))
        except ValueError:
            rel_path = Path(file_path).name

        # Se collab ativo, external changes atualizam Y.Doc
        if self._collab_manager and event_type == "modified" and not is_dir:
            try:
                await self._collab_manager.apply_external_change(rel_path, file_path)
            except Exception as e:
                print(f"[watcher] collab external change error: {e}", flush=True)

        # tree_changed para create/delete (afeta a árvore); file_changed para edits
        msg_type = "tree_changed" if is_dir or event_type in ("created", "deleted") else "file_changed"
        message: dict = {"type": msg_type, "path": rel_path, "event": event_type}

        # Incluir conteúdo inline para file_changed (evita HTTP round-trip no frontend)
        if msg_type == "file_changed" and event_type == "modified":
            content = self._read_inline_content(file_path)
            if content is not None:
                message["content"] = content
            # CRITICAL: atualizar document_store com o conteúdo externo.
            # Isso incrementa a versão, fazendo saves com base_version stale
            # serem rejeitados com 409 Conflict.
            # Para arquivos > 500KB onde inline content é None, lemos só para o hash.
            version_content = content
            if version_content is None:
                try:
                    version_content = Path(file_path).read_text(encoding="utf-8", errors="replace")
                except Exception:
                    version_content = None
            if version_content is not None:
                new_version = doc_store.update_version_from_disk(rel_path, version_content)
                message["version"] = new_version

        print(f"[watcher] {msg_type}: {rel_path} → {len(self._connections)} clients", flush=True)

        dead = set()
        for ws in self._connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        self._connections -= dead


watcher = WorkspaceWatcher()
