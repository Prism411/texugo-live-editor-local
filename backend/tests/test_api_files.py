import pytest
from pathlib import Path


@pytest.mark.asyncio
class TestFilesAPI:
    """Testes de integração da API de arquivos via HTTP."""

    async def test_health_endpoint(self, client):
        """GET /api/health deve retornar status ok."""
        res = await client.get("/api/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"

    async def test_get_file_tree_empty(self, client, workspace: Path):
        """GET /api/files/tree com workspace vazio retorna lista vazia."""
        res = await client.get("/api/files/tree")
        assert res.status_code == 200
        assert res.json() == []

    async def test_get_file_tree_with_files(self, client, workspace: Path):
        """GET /api/files/tree com arquivos retorna árvore correta."""
        (workspace / "main.tex").write_text("content")
        (workspace / "refs.bib").write_text("bib")
        res = await client.get("/api/files/tree")
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 2
        names = {item["name"] for item in data}
        assert "main.tex" in names
        assert "refs.bib" in names

    async def test_read_file_success(self, client, workspace: Path):
        """GET /api/files/read/ deve retornar conteúdo do arquivo."""
        (workspace / "doc.tex").write_text("\\section{Intro}")
        res = await client.get("/api/files/read/doc.tex")
        assert res.status_code == 200
        data = res.json()
        assert data["path"] == "doc.tex"
        assert data["content"] == "\\section{Intro}"

    async def test_read_file_not_found(self, client, workspace: Path):
        """GET /api/files/read/ com arquivo inexistente retorna 404."""
        res = await client.get("/api/files/read/ghost.tex")
        assert res.status_code == 404

    async def test_read_file_path_traversal(self, client, workspace: Path):
        """GET /api/files/read/ com path traversal retorna 403."""
        res = await client.get("/api/files/read/..%2F..%2Fetc%2Fpasswd")
        assert res.status_code == 403

    async def test_write_file_success(self, client, workspace: Path):
        """PUT /api/files/write/ deve criar/atualizar arquivo."""
        res = await client.put(
            "/api/files/write/new.tex",
            json={"content": "\\documentclass{article}"},
        )
        assert res.status_code == 200
        assert res.json()["saved"] is True
        assert (workspace / "new.tex").read_text() == "\\documentclass{article}"

    async def test_write_then_read_roundtrip(self, client, workspace: Path):
        """Escrita seguida de leitura deve retornar o mesmo conteúdo."""
        content = "São Paulo — equação $e^{i\\pi}+1=0$"
        await client.put("/api/files/write/math.tex", json={"content": content})
        res = await client.get("/api/files/read/math.tex")
        assert res.json()["content"] == content

    async def test_write_file_path_traversal(self, client, workspace: Path):
        """PUT /api/files/write/ com path traversal retorna 403."""
        res = await client.put(
            "/api/files/write/..%2F..%2Fevil.txt",
            json={"content": "hacked"},
        )
        assert res.status_code == 403
