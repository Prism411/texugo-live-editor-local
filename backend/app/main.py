"""Ponto de entrada da API — FastAPI com WebSocket, CORS e file watcher.

O lifespan inicia o watcher de filesystem ao subir e para ao desligar,
garantindo que mudanças no workspace sejam notificadas em tempo real.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.config import CORS_ORIGINS
from app.routers import files, compile, workspace, templates, annotations, preferences, git, ws, terminal
from app.services.file_watcher import watcher


@asynccontextmanager
async def lifespan(app: FastAPI):
    await watcher.start(config.WORKSPACE_DIR)
    yield
    await watcher.stop()


app = FastAPI(title="Texugo Live Editor API", lifespan=lifespan)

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


@app.get("/api/health")
async def health():
    return {"status": "ok"}
