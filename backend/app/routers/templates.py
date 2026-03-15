import shutil
from pathlib import Path

from fastapi import APIRouter, HTTPException

from app import config

router = APIRouter()

TEMPLATES_DIR = Path(__file__).parent.parent.parent / "templates"

TEMPLATE_META = {
    "sbc": {
        "name": "SBC",
        "description": "Sociedade Brasileira de Computação",
        "file": "sbc.tex",
        "support_dir": "sbc-files",
    },
    "springer-lncs": {
        "name": "Springer LNCS",
        "description": "Lecture Notes in Computer Science",
        "file": "springer-lncs.tex",
    },
    "ieee": {
        "name": "IEEE",
        "description": "IEEE Conference Paper",
        "file": "ieee.tex",
    },
    "abnt-article": {
        "name": "ABNT",
        "description": "Artigo padrão ABNT brasileiro",
        "file": "abnt-article.tex",
    },
    "simple": {
        "name": "Simples",
        "description": "Documento LaTeX básico",
        "file": "simple.tex",
    },
}


@router.get("/")
async def list_templates():
    """Lista templates disponíveis."""
    return [{"id": k, "name": v["name"], "description": v["description"]} for k, v in TEMPLATE_META.items()]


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


@router.post("/{template_id}/deploy")
async def deploy_template(template_id: str):
    """Copia o template e seus arquivos de suporte para o workspace ativo."""
    meta = TEMPLATE_META.get(template_id)
    if not meta:
        raise HTTPException(status_code=404, detail="Template não encontrado")

    template_path = TEMPLATES_DIR / meta["file"]
    if not template_path.exists():
        raise HTTPException(status_code=404, detail="Arquivo de template não encontrado")

    workspace = config.WORKSPACE_DIR

    # copiar main.tex
    dest = workspace / "main.tex"
    shutil.copy2(str(template_path), str(dest))

    copied_files = ["main.tex"]

    # copiar references.bib
    bib_path = TEMPLATES_DIR / "references.bib"
    if bib_path.exists():
        shutil.copy2(str(bib_path), str(workspace / "references.bib"))
        copied_files.append("references.bib")

    # copiar arquivos de suporte (.sty, .cls, etc)
    support_dir = meta.get("support_dir")
    if support_dir:
        support_path = TEMPLATES_DIR / support_dir
        if support_path.exists():
            for f in support_path.iterdir():
                shutil.copy2(str(f), str(workspace / f.name))
                copied_files.append(f.name)

    return {"deployed": True, "files": copied_files}
