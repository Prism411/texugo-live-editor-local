from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import files, compile

app = FastAPI(title="Texugo Live Editor API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(files.router, prefix="/api/files", tags=["files"])
app.include_router(compile.router, prefix="/api/compile", tags=["compile"])


@app.get("/api/health")
async def health():
    return {"status": "ok"}
