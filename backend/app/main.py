from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.routers import files, compile, workspace, templates, annotations, preferences, git

app = FastAPI(title="Texugo Live Editor API")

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


@app.get("/api/health")
async def health():
    return {"status": "ok"}
