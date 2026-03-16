"""Ponto de entrada da API — FastAPI com WebSocket, CORS e file watcher.

O lifespan inicia o watcher de filesystem ao subir e para ao desligar,
garantindo que mudanças no workspace sejam notificadas em tempo real.

Quando COLLAB_ENABLED=true, configura CORS permissivo para LAN,
inicia o WebsocketServer pycrdt para colaboração em tempo real,
e injeta o collab_manager no watcher para external change sync.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.config import CORS_ORIGINS
from app.routers import files, compile, workspace, templates, annotations, preferences, git, ws, terminal, collab
from app.services.file_watcher import watcher


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Iniciar collab server antes do watcher
    if config.COLLAB_ENABLED:
        from app.services.collab_manager import collab_manager
        await collab_manager.start()
        watcher.set_collab_manager(collab_manager)
        print(f"[collab] enabled — LAN IP: {config.COLLAB_HOST_IP}", flush=True)

    await watcher.start(config.WORKSPACE_DIR)

    yield

    await watcher.stop()
    if config.COLLAB_ENABLED:
        from app.services.collab_manager import collab_manager
        await collab_manager.stop()


app = FastAPI(title="Texugo Live Editor API", lifespan=lifespan)

# CORS: permissivo quando collab ativo (LAN access), restrito caso contrário
# Nota: allow_credentials=True é incompatível com allow_origins=["*"] per spec
if config.COLLAB_ENABLED:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(files.router, prefix="/api/files", tags=["files"])
app.include_router(compile.router, prefix="/api/compile", tags=["compile"])
app.include_router(workspace.router, prefix="/api/workspace", tags=["workspace"])
app.include_router(templates.router, prefix="/api/templates", tags=["templates"])
app.include_router(annotations.router, prefix="/api/annotations", tags=["annotations"])
app.include_router(preferences.router, prefix="/api/preferences", tags=["preferences"])
app.include_router(git.router, prefix="/api/git", tags=["git"])
app.include_router(ws.router)
app.include_router(terminal.router)
app.include_router(collab.router, prefix="/api/collab", tags=["collab"])


@app.get("/api/health")
async def health():
    return {"status": "ok", "collab": config.COLLAB_ENABLED}
