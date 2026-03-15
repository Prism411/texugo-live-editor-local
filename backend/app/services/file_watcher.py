import asyncio
import time
from pathlib import Path

from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler

from app import config

IGNORE_EXTENSIONS = {".aux", ".log", ".out", ".toc", ".bbl", ".blg", ".fls",
                     ".fdb_latexmk", ".synctex.gz", ".pdf"}
DEBOUNCE_MS = 1500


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
        event_type = event.event_type
        if event_type in ("closed", "closed_no_write", "modified"):
            event_type = "modified"
        elif event_type in ("opened",):
            return
        self._watcher._schedule_notify(src, event_type, event.is_directory)


class WorkspaceWatcher:
    def __init__(self):
        self._observer: Observer | None = None
        self._connections: set = set()
        self._debounce_timers: dict[str, asyncio.TimerHandle] = {}
        self._self_writes: dict[str, float] = {}
        self._last_broadcast: dict[str, float] = {}
        self._loop: asyncio.AbstractEventLoop | None = None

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
        self.stop_sync()
        self._start_observer(path)
        print(f"[watcher] restarted on {path}", flush=True)

    def add_connection(self, ws):
        self._connections.add(ws)

    def remove_connection(self, ws):
        self._connections.discard(ws)

    def mark_self_write(self, path: str):
        self._self_writes[path] = time.time()

    def _schedule_notify(self, file_path: str, event_type: str, is_dir: bool):
        if not self._loop:
            return
        resolved = str(Path(file_path).resolve())
        write_time = self._self_writes.get(resolved)
        if write_time and (time.time() - write_time) < 2.0:
            self._self_writes.pop(resolved, None)
            return
        self._loop.call_soon_threadsafe(self._debounce, file_path, event_type, is_dir)

    def _debounce(self, file_path: str, event_type: str, is_dir: bool):
        if file_path in self._debounce_timers:
            self._debounce_timers[file_path].cancel()
        self._debounce_timers[file_path] = self._loop.call_later(
            DEBOUNCE_MS / 1000,
            lambda: asyncio.ensure_future(self._broadcast(file_path, event_type, is_dir)),
        )

    async def _broadcast(self, file_path: str, event_type: str, is_dir: bool):
        # cooldown: não broadcast o mesmo arquivo mais de 1x por segundo
        now = time.time()
        last = self._last_broadcast.get(file_path, 0)
        if now - last < 1.0:
            return
        self._last_broadcast[file_path] = now

        try:
            rel_path = str(Path(file_path).relative_to(config.WORKSPACE_DIR))
        except ValueError:
            rel_path = Path(file_path).name

        msg_type = "tree_changed" if is_dir or event_type in ("created", "deleted") else "file_changed"
        message = {"type": msg_type, "path": rel_path, "event": event_type}
        print(f"[watcher] {msg_type}: {rel_path} → {len(self._connections)} clients", flush=True)

        dead = set()
        for ws in self._connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead.add(ws)
        self._connections -= dead


watcher = WorkspaceWatcher()
