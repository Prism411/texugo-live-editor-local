import json
import pytest
from pathlib import Path

from app.services.json_store import load_json, save_json


class TestLoadJson:
    """Testa carregamento de JSON com locking."""

    def test_load_nonexistent_returns_default_dict(self, tmp_path: Path):
        """Arquivo inexistente retorna {} por padrão."""
        result = load_json(tmp_path / "nope.json")
        assert result == {}

    def test_load_nonexistent_with_list_default(self, tmp_path: Path):
        """Arquivo inexistente com default=list retorna []."""
        result = load_json(tmp_path / "nope.json", default=list)
        assert result == []

    def test_load_nonexistent_with_static_default(self, tmp_path: Path):
        """Arquivo inexistente com default estático retorna o valor."""
        result = load_json(tmp_path / "nope.json", default={"key": "val"})
        assert result == {"key": "val"}

    def test_load_valid_json(self, tmp_path: Path):
        """Carrega JSON válido corretamente."""
        f = tmp_path / "data.json"
        f.write_text('{"name": "texugo", "version": 1}')
        result = load_json(f)
        assert result == {"name": "texugo", "version": 1}

    def test_load_invalid_json_returns_default(self, tmp_path: Path):
        """JSON inválido retorna default."""
        f = tmp_path / "bad.json"
        f.write_text("{broken json!!")
        result = load_json(f, default={"fallback": True})
        assert result == {"fallback": True}

    def test_load_empty_file_returns_default(self, tmp_path: Path):
        """Arquivo vazio retorna default."""
        f = tmp_path / "empty.json"
        f.write_text("")
        result = load_json(f, default=list)
        assert result == []

    def test_load_json_array(self, tmp_path: Path):
        """Carrega array JSON corretamente."""
        f = tmp_path / "arr.json"
        f.write_text('[1, 2, 3]')
        result = load_json(f)
        assert result == [1, 2, 3]


class TestSaveJson:
    """Testa salvamento atômico de JSON."""

    def test_save_creates_file(self, tmp_path: Path):
        """Cria arquivo JSON com conteúdo correto."""
        f = tmp_path / "out.json"
        save_json(f, {"key": "value"})
        assert f.exists()
        data = json.loads(f.read_text())
        assert data == {"key": "value"}

    def test_save_creates_parent_dirs(self, tmp_path: Path):
        """Cria diretórios pai automaticamente."""
        f = tmp_path / "deep" / "nested" / "data.json"
        save_json(f, [1, 2])
        assert f.exists()
        assert json.loads(f.read_text()) == [1, 2]

    def test_save_overwrites_existing(self, tmp_path: Path):
        """Sobrescreve arquivo existente."""
        f = tmp_path / "data.json"
        save_json(f, {"v": 1})
        save_json(f, {"v": 2})
        assert json.loads(f.read_text()) == {"v": 2}

    def test_save_with_indent(self, tmp_path: Path):
        """Salva com indentação de 2 espaços."""
        f = tmp_path / "fmt.json"
        save_json(f, {"a": 1})
        content = f.read_text()
        assert "  " in content

    def test_roundtrip(self, tmp_path: Path):
        """Save + load preserva dados complexos."""
        f = tmp_path / "round.json"
        data = {
            "users": [{"id": "abc", "name": "Jader"}],
            "count": 42,
            "nested": {"deep": {"value": True}},
        }
        save_json(f, data)
        loaded = load_json(f)
        assert loaded == data
