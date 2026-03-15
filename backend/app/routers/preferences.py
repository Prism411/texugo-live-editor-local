from fastapi import APIRouter
from pydantic import BaseModel

from app.services.preferences import DEFAULTS, load_preferences, save_preferences

router = APIRouter()


class PreferencesUpdate(BaseModel):
    preferences: dict


@router.get("/defaults")
async def get_defaults():
    """Retorna os valores padrão (fonte única de verdade)."""
    return DEFAULTS


@router.get("/")
async def get_preferences():
    """Retorna todas as preferências do usuário."""
    return load_preferences()


@router.put("/")
async def update_preferences(body: PreferencesUpdate):
    """Atualiza preferências (merge parcial)."""
    return save_preferences(body.preferences)
