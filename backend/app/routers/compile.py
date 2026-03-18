from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.services.compiler import compile_latex
from app.services.path_utils import resolve_workspace_path, ensure_suffix

router = APIRouter()


class CompileRequest(BaseModel):
    file_path: str


@router.post("/")
async def compile_file(body: CompileRequest):
    """Compila um arquivo .tex e retorna o resultado."""
    result = await compile_latex(body.file_path)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result)
    return result


@router.get("/pdf/{file_path:path}")
async def get_pdf(file_path: str):
    """Serve um pdf compilado."""
    try:
        pdf_path = resolve_workspace_path(file_path)
        ensure_suffix(pdf_path, ".pdf")
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))

    if not pdf_path.exists():
        raise HTTPException(status_code=404, detail="PDF not found")

    response = FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=pdf_path.name,
        content_disposition_type="inline",
    )
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return response
