import pytest
from pathlib import Path


@pytest.mark.asyncio
class TestAnnotationsAPI:
    """Testes de integração da API de anotações."""

    async def _create_user(self, client) -> str:
        res = await client.post("/api/annotations/user", json={"name": "Tester"})
        assert res.status_code == 200
        return res.json()["id"]

    async def test_identify_user(self, client, workspace: Path):
        """POST /api/annotations/user cria/retorna usuário."""
        res = await client.post("/api/annotations/user", json={"name": "Jader"})
        assert res.status_code == 200
        data = res.json()
        assert data["name"] == "Jader"
        assert "id" in data

    async def test_identify_user_no_name(self, client, workspace: Path):
        """POST /api/annotations/user sem nome usa getpass fallback."""
        res = await client.post("/api/annotations/user", json={})
        assert res.status_code == 200
        assert "name" in res.json()

    async def test_list_users(self, client, workspace: Path):
        """GET /api/annotations/users lista usuários registrados."""
        await client.post("/api/annotations/user", json={"name": "Jader"})
        res = await client.get("/api/annotations/users")
        assert res.status_code == 200
        assert len(res.json()) >= 1

    async def test_create_annotation(self, client, workspace: Path):
        """POST /api/annotations cria anotação."""
        uid = await self._create_user(client)
        res = await client.post("/api/annotations/", json={
            "file": "main.tex", "line": 10, "text": "Revisar", "user_id": uid,
        })
        assert res.status_code == 200
        data = res.json()
        assert data["file"] == "main.tex"
        assert data["text"] == "Revisar"
        assert data["resolved"] is False

    async def test_list_annotations(self, client, workspace: Path):
        """GET /api/annotations retorna todas as anotações."""
        uid = await self._create_user(client)
        await client.post("/api/annotations/", json={
            "file": "a.tex", "text": "nota A", "user_id": uid,
        })
        await client.post("/api/annotations/", json={
            "file": "b.tex", "text": "nota B", "user_id": uid,
        })
        res = await client.get("/api/annotations/")
        assert res.status_code == 200
        assert len(res.json()) == 2

    async def test_filter_annotations_by_file(self, client, workspace: Path):
        """GET /api/annotations?file=X filtra por arquivo."""
        uid = await self._create_user(client)
        await client.post("/api/annotations/", json={
            "file": "a.tex", "text": "nota A", "user_id": uid,
        })
        await client.post("/api/annotations/", json={
            "file": "b.tex", "text": "nota B", "user_id": uid,
        })
        res = await client.get("/api/annotations/?file=a.tex")
        data = res.json()
        assert len(data) == 1
        assert data[0]["file"] == "a.tex"

    async def test_reply_to_annotation(self, client, workspace: Path):
        """POST /api/annotations/reply responde a uma anotação."""
        uid = await self._create_user(client)
        ann = await client.post("/api/annotations/", json={
            "file": "main.tex", "text": "Pergunta?", "user_id": uid,
        })
        ann_id = ann.json()["id"]
        res = await client.post("/api/annotations/reply", json={
            "parent_id": ann_id, "text": "Resposta!", "user_id": uid,
        })
        assert res.status_code == 200
        assert res.json()["parent_id"] == ann_id

    async def test_reply_nonexistent_parent(self, client, workspace: Path):
        """POST /api/annotations/reply com parent inexistente retorna 404."""
        uid = await self._create_user(client)
        res = await client.post("/api/annotations/reply", json={
            "parent_id": "fantasma", "text": "Oi", "user_id": uid,
        })
        assert res.status_code == 404

    async def test_resolve_annotation(self, client, workspace: Path):
        """PUT /api/annotations/resolve marca como resolvida."""
        uid = await self._create_user(client)
        ann = await client.post("/api/annotations/", json={
            "file": "main.tex", "text": "TODO", "user_id": uid,
        })
        res = await client.put("/api/annotations/resolve", json={"id": ann.json()["id"]})
        assert res.status_code == 200
        assert res.json()["resolved"] is True

    async def test_resolve_nonexistent(self, client, workspace: Path):
        """PUT /api/annotations/resolve com id inexistente retorna 404."""
        res = await client.put("/api/annotations/resolve", json={"id": "nope"})
        assert res.status_code == 404

    async def test_delete_annotation(self, client, workspace: Path):
        """DELETE /api/annotations/{id} remove anotação."""
        uid = await self._create_user(client)
        ann = await client.post("/api/annotations/", json={
            "file": "main.tex", "text": "deletar", "user_id": uid,
        })
        res = await client.delete(f"/api/annotations/{ann.json()['id']}")
        assert res.status_code == 200
        # verificar que foi removida
        listing = await client.get("/api/annotations/")
        assert len(listing.json()) == 0

    async def test_delete_nonexistent(self, client, workspace: Path):
        """DELETE /api/annotations/{id} inexistente retorna 404."""
        res = await client.delete("/api/annotations/fantasma")
        assert res.status_code == 404
