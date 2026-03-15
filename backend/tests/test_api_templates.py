import pytest
from pathlib import Path


@pytest.mark.asyncio
class TestTemplatesAPI:
    """Testes de integração da API de templates."""

    async def test_list_templates(self, client):
        """GET /api/templates retorna lista de templates."""
        res = await client.get("/api/templates/")
        assert res.status_code == 200
        data = res.json()
        assert isinstance(data, list)
        assert len(data) >= 5
        ids = {t["id"] for t in data}
        assert "simple" in ids
        assert "sbc" in ids
        assert "ieee" in ids

    async def test_list_templates_has_required_fields(self, client):
        """Cada template na lista tem id, name e description."""
        res = await client.get("/api/templates/")
        for t in res.json():
            assert "id" in t
            assert "name" in t
            assert "description" in t

    async def test_get_template_simple(self, client):
        """GET /api/templates/simple retorna conteúdo do template."""
        res = await client.get("/api/templates/simple")
        assert res.status_code == 200
        data = res.json()
        assert data["id"] == "simple"
        assert "\\documentclass" in data["content"]

    async def test_get_template_sbc(self, client):
        """GET /api/templates/sbc retorna conteúdo SBC."""
        res = await client.get("/api/templates/sbc")
        assert res.status_code == 200
        assert "content" in res.json()

    async def test_get_template_nonexistent(self, client):
        """GET /api/templates/xyz retorna 404."""
        res = await client.get("/api/templates/nao_existe")
        assert res.status_code == 404

    async def test_deploy_template_simple(self, client, workspace: Path):
        """POST /api/templates/simple/deploy copia template para workspace."""
        res = await client.post("/api/templates/simple/deploy")
        assert res.status_code == 200
        data = res.json()
        assert data["deployed"] is True
        assert "main.tex" in data["files"]
        assert (workspace / "main.tex").exists()
        content = (workspace / "main.tex").read_text()
        assert "\\documentclass" in content

    async def test_deploy_template_copies_bib(self, client, workspace: Path):
        """Deploy copia references.bib se existir."""
        res = await client.post("/api/templates/simple/deploy")
        data = res.json()
        if "references.bib" in data["files"]:
            assert (workspace / "references.bib").exists()

    async def test_deploy_sbc_copies_support_files(self, client, workspace: Path):
        """Deploy SBC copia arquivos de suporte (.sty, .cls)."""
        res = await client.post("/api/templates/sbc/deploy")
        assert res.status_code == 200
        data = res.json()
        # SBC tem support_dir com .sty files
        assert len(data["files"]) > 1

    async def test_deploy_nonexistent(self, client, workspace: Path):
        """POST /api/templates/xyz/deploy retorna 404."""
        res = await client.post("/api/templates/nao_existe/deploy")
        assert res.status_code == 404
