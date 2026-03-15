import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.services.compiler import compile_latex

WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", "/workspace"))

router = APIRouter()


class CompileRequest(BaseModel):
    file_path: str


@router.post("/")
async def compile_file(body: CompileRequest):
    """Compile a .tex file and return the compilation result."""
    result = await compile_latex(body.file_path)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result)
    return result


@router.get("/pdf/{file_path:path}")
async def get_pdf(file_path: str):
    """Serve a compiled PDF file."""
    pdf_path = (WORKSPACE_DIR / file_path).resolve()

    if not str(pdf_path).startswith(str(WORKSPACE_DIR)):
        raise HTTPException(status_code=403, detail="Path traversal not allowed")

    if not pdf_path.exists() or pdf_path.suffix != ".pdf":
        raise HTTPException(status_code=404, detail="PDF not found")

    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=pdf_path.name,
    )
