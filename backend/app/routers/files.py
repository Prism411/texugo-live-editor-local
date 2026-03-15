from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.file_manager import get_file_tree, read_file, write_file

router = APIRouter()


class FileContent(BaseModel):
    content: str


@router.get("/tree")
async def list_files():
    """Return the full file tree of the workspace."""
    return get_file_tree()


@router.get("/read/{file_path:path}")
async def get_file(file_path: str):
    """Read a file's content by its relative path."""
    try:
        content = read_file(file_path)
        return {"path": file_path, "content": content}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="File not found")
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.put("/write/{file_path:path}")
async def save_file(file_path: str, body: FileContent):
    """Write content to a file by its relative path."""
    try:
        write_file(file_path, body.content)
        return {"path": file_path, "saved": True}
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
