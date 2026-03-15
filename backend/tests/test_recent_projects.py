import pytest
from pathlib import Path
from unittest.mock import patch

from app.services.recent_projects import get_recent, add_recent, remove_recent, DATA_FILE


class TestRecentProjects:
    """Testa gerenciamento de projetos recentes."""

    @pytest.fixture(autouse=True)
    def _isolate_data_file(self, tmp_path: Path, monkeypatch):
        """Isola DATA_FILE para cada teste."""
        monkeypatch.setattr("app.services.recent_projects.DATA_FILE", tmp_path / "recent.json")

    def test_empty_initially(self):
        """Lista vazia quando não há recentes."""
        assert get_recent() == []

    def test_add_project(self):
        """Adicionar projeto aparece na lista."""
        add_recent("/home/user/proj1")
        recent = get_recent()
        assert len(recent) == 1
        assert recent[0]["path"] == "/home/user/proj1"
        assert recent[0]["name"] == "proj1"
        assert "last_opened" in recent[0]

    def test_most_recent_first(self):
        """Projeto mais recente aparece primeiro."""
        add_recent("/proj/a")
        add_recent("/proj/b")
        recent = get_recent()
        assert recent[0]["path"] == "/proj/b"
        assert recent[1]["path"] == "/proj/a"

    def test_deduplicates(self):
        """Re-abrir projeto move para o topo sem duplicar."""
        add_recent("/proj/a")
        add_recent("/proj/b")
        add_recent("/proj/a")
        recent = get_recent()
        assert len(recent) == 2
        assert recent[0]["path"] == "/proj/a"

    def test_max_limit(self, monkeypatch):
        """Respeita limite máximo de 20 projetos."""
        monkeypatch.setattr("app.services.recent_projects.MAX_RECENT", 3)
        for i in range(5):
            add_recent(f"/proj/{i}")
        recent = get_recent()
        assert len(recent) == 3
        assert recent[0]["path"] == "/proj/4"

    def test_remove_project(self):
        """Remove projeto da lista."""
        add_recent("/proj/a")
        add_recent("/proj/b")
        remove_recent("/proj/a")
        recent = get_recent()
        assert len(recent) == 1
        assert recent[0]["path"] == "/proj/b"

    def test_remove_nonexistent(self):
        """Remover projeto inexistente não dá erro."""
        add_recent("/proj/a")
        remove_recent("/proj/nao_existe")
        assert len(get_recent()) == 1
