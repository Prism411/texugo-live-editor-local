from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.services.annotations import (
    get_or_create_user,
    list_users,
    get_annotations,
    add_annotation,
    add_reply,
    resolve_annotation,
    delete_annotation,
    batch_update_positions,
)

router = APIRouter()


class UserRequest(BaseModel):
    name: str | None = None


class AnnotationRequest(BaseModel):
    file: str
    line: int | None = None
    line_end: int | None = None
    char_from: int | None = None
    char_to: int | None = None
    text: str
    selected_text: str | None = None
    user_id: str


class ResolveRequest(BaseModel):
    id: str


class ReplyRequest(BaseModel):
    parent_id: str
    text: str
    user_id: str


class PositionUpdate(BaseModel):
    id: str
    char_from: int
    char_to: int


class PositionUpdateRequest(BaseModel):
    updates: list[PositionUpdate]


# --- users ---

@router.post("/user")
async def identify_user(body: UserRequest):
    """Identifica ou cria o usuário baseado no hash da máquina."""
    user = get_or_create_user(body.name)
    return user


@router.get("/users")
async def get_users():
    """Lista todos os usuários que já acessaram este workspace."""
    return list_users()


# --- annotations ---

@router.get("/")
async def list_annotations(file: str | None = None):
    """Lista anotações, opcionalmente filtradas por arquivo."""
    return get_annotations(file)


@router.post("/")
async def create_annotation(body: AnnotationRequest):
    """Cria uma nova anotação em um arquivo."""
    annotation = add_annotation(
        body.file, body.line, body.text, body.user_id,
        body.line_end, body.char_from, body.char_to, body.selected_text,
    )
    return annotation


@router.post("/reply")
async def reply_annotation(body: ReplyRequest):
    """Responde a uma anotação existente."""
    reply = add_reply(body.parent_id, body.text, body.user_id)
    if not reply:
        raise HTTPException(status_code=404, detail="Anotação pai não encontrada")
    return reply


@router.put("/resolve")
async def mark_resolved(body: ResolveRequest):
    """Marca uma anotação como resolvida."""
    if not resolve_annotation(body.id):
        raise HTTPException(status_code=404, detail="Anotação não encontrada")
    return {"resolved": True}


@router.patch("/positions")
async def update_positions(body: PositionUpdateRequest):
    """Atualiza posições de anotações em lote (após edição do documento)."""
    count = batch_update_positions([u.model_dump() for u in body.updates])
    return {"updated": count}


@router.delete("/{annotation_id}")
async def remove_annotation(annotation_id: str):
    """Remove uma anotação."""
    if not delete_annotation(annotation_id):
        raise HTTPException(status_code=404, detail="Anotação não encontrada")
    return {"deleted": True}
