import pytest
from pathlib import Path


@pytest.mark.asyncio
class TestWorkspaceAPI:
    """Testes de integração da API de workspace."""

    async def test_get_workspace(self, client, workspace: Path):
        """GET /api/workspace retorna o workspace atual."""
        res = await client.get("/api/workspace/")
        assert res.status_code == 200
        data = res.json()
        assert data["path"] == str(workspace)
        assert "name" in data

    async def test_set_workspace_valid(self, client, workspace: Path):
        """PUT /api/workspace com diretório válido altera o workspace."""
        new_dir = workspace / "projeto"
        new_dir.mkdir()
        res = await client.put("/api/workspace/", json={"path": str(new_dir)})
        assert res.status_code == 200
        assert res.json()["name"] == "projeto"

    async def test_set_workspace_nonexistent(self, client, workspace: Path):
        """PUT /api/workspace com diretório inexistente retorna 404."""
        res = await client.put("/api/workspace/", json={"path": "/tmp/nao_existe_xyz_123"})
        assert res.status_code == 404

    async def test_set_workspace_file_not_dir(self, client, workspace: Path):
        """PUT /api/workspace com arquivo (não diretório) retorna 400."""
        f = workspace / "arquivo.txt"
        f.write_text("nao sou dir")
        res = await client.put("/api/workspace/", json={"path": str(f)})
        assert res.status_code == 400

    async def test_browse_default(self, client, workspace: Path):
        """GET /api/workspace/browse sem path retorna diretórios."""
        res = await client.get("/api/workspace/browse")
        assert res.status_code == 200
        data = res.json()
        assert "current" in data
        assert "directories" in data
        assert isinstance(data["directories"], list)

    async def test_browse_specific_path(self, client, workspace: Path):
        """GET /api/workspace/browse com path mostra subdiretórios."""
        sub = workspace / "projetos"
        sub.mkdir()
        (sub / "alpha").mkdir()
        (sub / "beta").mkdir()
        (sub / ".hidden").mkdir()
        res = await client.get(f"/api/workspace/browse?path={sub}")
        assert res.status_code == 200
        data = res.json()
        names = [d["name"] for d in data["directories"]]
        assert "alpha" in names
        assert "beta" in names
        assert ".hidden" not in names

    async def test_browse_nonexistent(self, client):
        """GET /api/workspace/browse com path inexistente retorna 404."""
        res = await client.get("/api/workspace/browse?path=/tmp/nao_existe_browse_xyz")
        assert res.status_code == 404

    async def test_mkdir(self, client, workspace: Path):
        """POST /api/workspace/mkdir cria diretório."""
        res = await client.post("/api/workspace/mkdir", json={
            "path": str(workspace), "name": "novo_dir"
        })
        assert res.status_code == 200
        assert (workspace / "novo_dir").is_dir()

    async def test_mkdir_already_exists(self, client, workspace: Path):
        """POST /api/workspace/mkdir com diretório existente retorna 409."""
        (workspace / "existe").mkdir()
        res = await client.post("/api/workspace/mkdir", json={
            "path": str(workspace), "name": "existe"
        })
        assert res.status_code == 409

    async def test_rmdir(self, client, workspace: Path):
        """DELETE /api/workspace/rmdir remove diretório."""
        target = workspace / "remover"
        target.mkdir()
        (target / "file.txt").write_text("conteudo")
        res = await client.request("DELETE", "/api/workspace/rmdir", json={"path": str(target)})
        assert res.status_code == 200
        assert not target.exists()

    async def test_rmdir_nonexistent(self, client, workspace: Path):
        """DELETE /api/workspace/rmdir com path inexistente retorna 404."""
        res = await client.request("DELETE", "/api/workspace/rmdir", json={"path": "/tmp/nao_existe_rmdir_xyz"})
        assert res.status_code == 404

    async def test_recent_projects_empty(self, client, workspace: Path):
        """GET /api/workspace/recent retorna lista vazia inicialmente."""
        res = await client.get("/api/workspace/recent")
        assert res.status_code == 200
        # pode ter recentes de testes anteriores, verificamos apenas o tipo
        assert isinstance(res.json(), list)
