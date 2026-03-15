import pytest
from pathlib import Path

from app.services.annotations import (
    get_or_create_user,
    list_users,
    get_annotations,
    add_annotation,
    add_reply,
    resolve_annotation,
    delete_annotation,
)


class TestUsers:
    """Testa o sistema de usuários por machine hash."""

    def test_create_user_auto_name(self, workspace: Path):
        """Cria usuário com nome automático (getpass.getuser)."""
        user = get_or_create_user()
        assert "id" in user
        assert "name" in user
        assert len(user["id"]) == 12

    def test_create_user_with_name(self, workspace: Path):
        """Cria usuário com nome personalizado."""
        user = get_or_create_user("Jader")
        assert user["name"] == "Jader"

    def test_same_machine_returns_same_user(self, workspace: Path):
        """Mesma máquina deve retornar o mesmo usuário."""
        u1 = get_or_create_user("User A")
        u2 = get_or_create_user()
        assert u1["id"] == u2["id"]

    def test_update_display_name(self, workspace: Path):
        """Atualizar display name de um usuário existente."""
        u1 = get_or_create_user("Antigo")
        u2 = get_or_create_user("Novo")
        assert u2["name"] == "Novo"
        assert u1["id"] == u2["id"]

    def test_list_users(self, workspace: Path):
        """Listar todos os usuários registrados."""
        get_or_create_user("Jader")
        users = list_users()
        assert len(users) >= 1
        assert any(u["name"] == "Jader" for u in users)


class TestAnnotations:
    """Testa CRUD de anotações."""

    def _make_user(self, workspace: Path) -> str:
        return get_or_create_user("Tester")["id"]

    def test_add_annotation(self, workspace: Path):
        """Criar uma anotação básica."""
        uid = self._make_user(workspace)
        ann = add_annotation("main.tex", 10, "Corrigir aqui", uid)
        assert ann["file"] == "main.tex"
        assert ann["line"] == 10
        assert ann["text"] == "Corrigir aqui"
        assert ann["resolved"] is False
        assert ann["parent_id"] is None
        assert "id" in ann
        assert "author" in ann

    def test_add_annotation_with_selection(self, workspace: Path):
        """Criar anotação com seleção de texto."""
        uid = self._make_user(workspace)
        ann = add_annotation("main.tex", 5, "Ver isso", uid,
                             line_end=7, char_from=0, char_to=15,
                             selected_text="texto selecionado")
        assert ann["line"] == 5
        assert ann["line_end"] == 7
        assert ann["char_from"] == 0
        assert ann["char_to"] == 15
        assert ann["selected_text"] == "texto selecionado"

    def test_get_annotations_empty(self, workspace: Path):
        """Sem anotações retorna lista vazia."""
        assert get_annotations() == []

    def test_get_annotations_all(self, workspace: Path):
        """Buscar todas as anotações."""
        uid = self._make_user(workspace)
        add_annotation("a.tex", 1, "nota 1", uid)
        add_annotation("b.tex", 2, "nota 2", uid)
        all_ann = get_annotations()
        assert len(all_ann) == 2

    def test_get_annotations_filtered_by_file(self, workspace: Path):
        """Filtrar anotações por arquivo."""
        uid = self._make_user(workspace)
        add_annotation("a.tex", 1, "nota A", uid)
        add_annotation("b.tex", 2, "nota B", uid)
        filtered = get_annotations("a.tex")
        assert len(filtered) == 1
        assert filtered[0]["file"] == "a.tex"

    def test_resolve_annotation(self, workspace: Path):
        """Marcar anotação como resolvida."""
        uid = self._make_user(workspace)
        ann = add_annotation("main.tex", 1, "TODO", uid)
        assert resolve_annotation(ann["id"]) is True
        resolved = get_annotations()
        assert resolved[0]["resolved"] is True

    def test_resolve_nonexistent(self, workspace: Path):
        """Resolver anotação inexistente retorna False."""
        assert resolve_annotation("inexistente") is False

    def test_delete_annotation(self, workspace: Path):
        """Deletar uma anotação."""
        uid = self._make_user(workspace)
        ann = add_annotation("main.tex", 1, "remover", uid)
        assert delete_annotation(ann["id"]) is True
        assert get_annotations() == []

    def test_delete_nonexistent(self, workspace: Path):
        """Deletar anotação inexistente retorna False."""
        assert delete_annotation("fantasma") is False


class TestReplies:
    """Testa replies em anotações."""

    def _setup(self, workspace: Path) -> tuple[str, dict]:
        uid = get_or_create_user("Tester")["id"]
        ann = add_annotation("main.tex", 1, "pergunta", uid)
        return uid, ann

    def test_reply_to_annotation(self, workspace: Path):
        """Responder a uma anotação existente."""
        uid, ann = self._setup(workspace)
        reply = add_reply(ann["id"], "resposta", uid)
        assert reply is not None
        assert reply["parent_id"] == ann["id"]
        assert reply["text"] == "resposta"
        assert reply["file"] == ann["file"]

    def test_reply_inherits_position(self, workspace: Path):
        """Reply herda posição (line, file) do parent."""
        uid, ann = self._setup(workspace)
        reply = add_reply(ann["id"], "concordo", uid)
        assert reply["line"] == ann["line"]

    def test_reply_to_nonexistent(self, workspace: Path):
        """Reply a parent inexistente retorna None."""
        uid = get_or_create_user("Tester")["id"]
        assert add_reply("fantasma", "oi", uid) is None

    def test_replies_appear_in_listing(self, workspace: Path):
        """Replies aparecem na listagem geral."""
        uid, ann = self._setup(workspace)
        add_reply(ann["id"], "sim", uid)
        all_ann = get_annotations()
        assert len(all_ann) == 2
        parents = [a for a in all_ann if a["parent_id"] is None]
        replies = [a for a in all_ann if a["parent_id"] is not None]
        assert len(parents) == 1
        assert len(replies) == 1
