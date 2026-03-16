from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.file_manager import get_file_tree, read_file, write_file
from app.services.document_store import doc_store

router = APIRouter()


class FileContent(BaseModel):
    content: str
    base_version: int | None = None


@router.get("/tree")
async def list_files():
    """Return the full file tree of the workspace."""
    return get_file_tree()


@router.get("/read/{file_path:path}")
async def get_file(file_path: str):
    """Read a file's content by its relative path."""
    try:
        content = read_file(file_path)
        version = doc_store.get_version(file_path)
        if version.version == 0:
            doc_store.update_version(file_path, content)
        return {
            "path": file_path,
            "content": content,
            "version": doc_store.get_version(file_path).version,
        }
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="File not found")
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.put("/write/{file_path:path}")
async def save_file(file_path: str, body: FileContent):
    """Write content to a file by its relative path.

    If `base_version` is provided and doesn't match the current version,
    returns 409 Conflict.
    """
    try:
        if body.base_version is not None and doc_store.check_conflict(file_path, body.base_version):
            current = doc_store.get_version(file_path)
            raise HTTPException(
                status_code=409,
                detail={
                    "message": "Version conflict — file was modified",
                    "current_version": current.version,
                },
            )

        write_file(file_path, body.content)
        new_version = doc_store.update_version(file_path, body.content)
        return {"path": file_path, "saved": True, "version": new_version}
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=403, detail=str(e))
