import pytest
from pathlib import Path


@pytest.mark.asyncio
class TestCompileAPI:
    """Testes de integração da API de compilação."""

    async def test_compile_nonexistent_file(self, client, workspace: Path):
        """POST /api/compile/ com arquivo inexistente retorna 400."""
        res = await client.post("/api/compile/", json={"file_path": "ghost.tex"})
        assert res.status_code == 400

    async def test_compile_non_tex_file(self, client, workspace: Path):
        """POST /api/compile/ com arquivo não-.tex retorna 400."""
        (workspace / "readme.md").write_text("# hello")
        res = await client.post("/api/compile/", json={"file_path": "readme.md"})
        assert res.status_code == 400
        detail = res.json()["detail"]
        assert detail["success"] is False

    async def test_compile_path_traversal(self, client, workspace: Path):
        """POST /api/compile/ com path traversal retorna 400."""
        res = await client.post(
            "/api/compile/",
            json={"file_path": "../../etc/passwd"},
        )
        assert res.status_code == 400

    async def test_get_pdf_not_found(self, client, workspace: Path):
        """GET /api/compile/pdf/ com pdf inexistente retorna 404."""
        res = await client.get("/api/compile/pdf/output.pdf")
        assert res.status_code == 404

    async def test_get_pdf_non_pdf_extension(self, client, workspace: Path):
        """GET /api/compile/pdf/ com extensão não-pdf retorna 403."""
        (workspace / "main.tex").write_text("content")
        res = await client.get("/api/compile/pdf/main.tex")
        assert res.status_code == 403

    async def test_get_pdf_path_traversal(self, client, workspace: Path):
        """GET /api/compile/pdf/ com path traversal retorna 403."""
        res = await client.get("/api/compile/pdf/..%2F..%2Fetc%2Fpasswd")
        assert res.status_code == 403

    async def test_get_pdf_serves_existing(self, client, workspace: Path):
        """GET /api/compile/pdf/ deve servir um pdf existente com content-type correto."""
        pdf_content = b"%PDF-1.4 fake pdf content"
        (workspace / "output.pdf").write_bytes(pdf_content)
        res = await client.get("/api/compile/pdf/output.pdf")
        assert res.status_code == 200
        assert res.headers["content-type"] == "application/pdf"
        assert res.content == pdf_content
