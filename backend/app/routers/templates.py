from pathlib import Path

from fastapi import APIRouter, HTTPException

router = APIRouter()

TEMPLATES_DIR = Path(__file__).parent.parent.parent / "templates"

TEMPLATE_META = {
    "sbc": {"name": "SBC", "description": "Sociedade Brasileira de Computação", "file": "sbc.tex"},
    "springer-lncs": {"name": "Springer LNCS", "description": "Lecture Notes in Computer Science", "file": "springer-lncs.tex"},
    "ieee": {"name": "IEEE", "description": "IEEE Conference Paper", "file": "ieee.tex"},
    "abnt-article": {"name": "ABNT", "description": "Artigo padrão ABNT brasileiro", "file": "abnt-article.tex"},
    "simple": {"name": "Simples", "description": "Documento LaTeX básico", "file": "simple.tex"},
}


@router.get("/")
async def list_templates():
    """Lista templates disponíveis."""
    return [{"id": k, **v} for k, v in TEMPLATE_META.items()]


@router.get("/{template_id}")
async def get_template(template_id: str):
    """Retorna o conteúdo de um template."""
    meta = TEMPLATE_META.get(template_id)
    if not meta:
        raise HTTPException(status_code=404, detail="Template não encontrado")

    template_path = TEMPLATES_DIR / meta["file"]
    if not template_path.exists():
        raise HTTPException(status_code=404, detail="Arquivo de template não encontrado")

    return {
        "id": template_id,
        "name": meta["name"],
        "content": template_path.read_text(encoding="utf-8"),
    }
