import pytest
from pathlib import Path

from app.services.preferences import DEFAULTS, load_preferences, save_preferences, _deep_merge


class TestDeepMerge:
    """Testa a função de merge profundo."""

    def test_flat_merge(self):
        """Merge de chaves simples."""
        result = _deep_merge({"a": 1, "b": 2}, {"b": 3, "c": 4})
        assert result == {"a": 1, "b": 3, "c": 4}

    def test_nested_merge(self):
        """Override parcial de dict aninhado preserva subkeys."""
        base = {"theme": {"bg": "#000", "fg": "#fff"}, "name": "x"}
        override = {"theme": {"bg": "#111"}}
        result = _deep_merge(base, override)
        assert result["theme"]["bg"] == "#111"
        assert result["theme"]["fg"] == "#fff"
        assert result["name"] == "x"

    def test_empty_override(self):
        """Override vazio retorna cópia do base."""
        base = {"a": 1}
        result = _deep_merge(base, {})
        assert result == {"a": 1}

    def test_replace_non_dict_with_value(self):
        """Se override tem valor não-dict para chave dict, substitui."""
        base = {"a": {"nested": True}}
        result = _deep_merge(base, {"a": "flat"})
        assert result["a"] == "flat"


class TestPreferencesService:
    """Testa load/save de preferências."""

    def test_load_defaults_when_no_file(self, workspace: Path, monkeypatch):
        """Sem arquivo de prefs, retorna DEFAULTS completo."""
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", workspace / "prefs.json")
        prefs = load_preferences()
        assert prefs["compileMode"] == DEFAULTS["compileMode"]
        assert prefs["fontSize"] == DEFAULTS["fontSize"]
        assert prefs["syntaxColors"] == DEFAULTS["syntaxColors"]

    def test_save_and_load_roundtrip(self, workspace: Path, monkeypatch):
        """Salvar e carregar preferências deve preservar valores."""
        prefs_file = workspace / "prefs.json"
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", prefs_file)
        save_preferences({"userName": "Jader", "fontSize": 18})
        loaded = load_preferences()
        assert loaded["userName"] == "Jader"
        assert loaded["fontSize"] == 18
        # defaults preservados
        assert loaded["compileMode"] == DEFAULTS["compileMode"]

    def test_partial_update_preserves_existing(self, workspace: Path, monkeypatch):
        """Update parcial não apaga dados existentes."""
        prefs_file = workspace / "prefs.json"
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", prefs_file)
        save_preferences({"userName": "A", "fontSize": 16})
        save_preferences({"fontSize": 20})
        loaded = load_preferences()
        assert loaded["userName"] == "A"
        assert loaded["fontSize"] == 20

    def test_nested_update_preserves_siblings(self, workspace: Path, monkeypatch):
        """Update de syntaxColors.command preserva syntaxColors.bold."""
        prefs_file = workspace / "prefs.json"
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", prefs_file)
        save_preferences({"syntaxColors": {"command": "#ff0000"}})
        loaded = load_preferences()
        assert loaded["syntaxColors"]["command"] == "#ff0000"
        assert loaded["syntaxColors"]["bold"] == DEFAULTS["syntaxColors"]["bold"]

    def test_defaults_has_all_expected_keys(self):
        """DEFAULTS deve conter todas as chaves obrigatórias."""
        expected_keys = [
            "defaultWorkspace", "userName", "syntaxColors", "editorTheme",
            "compileMode", "compileOnOpen", "autoCompileDelay", "fontSize",
            "fontFamily", "annotationColor", "showAnnotationOnHover",
        ]
        for key in expected_keys:
            assert key in DEFAULTS, f"Missing key: {key}"


@pytest.mark.asyncio
class TestPreferencesAPI:
    """Testes de integração da API de preferências."""

    async def test_get_preferences(self, client, workspace: Path, monkeypatch):
        """GET /api/preferences retorna defaults quando sem arquivo."""
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", workspace / "prefs.json")
        res = await client.get("/api/preferences/")
        assert res.status_code == 200
        data = res.json()
        assert data["compileMode"] == "on-save"
        assert "syntaxColors" in data

    async def test_get_defaults_endpoint(self, client):
        """GET /api/preferences/defaults retorna DEFAULTS do backend."""
        res = await client.get("/api/preferences/defaults")
        assert res.status_code == 200
        data = res.json()
        assert data["fontSize"] == 14
        assert data["syntaxColors"]["command"] == "#cba6f7"

    async def test_put_preferences(self, client, workspace: Path, monkeypatch):
        """PUT /api/preferences atualiza e retorna merged."""
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", workspace / "prefs.json")
        res = await client.put("/api/preferences/", json={"preferences": {"userName": "Jader"}})
        assert res.status_code == 200
        data = res.json()
        assert data["userName"] == "Jader"
        assert data["fontSize"] == DEFAULTS["fontSize"]

    async def test_put_then_get_roundtrip(self, client, workspace: Path, monkeypatch):
        """PUT seguido de GET deve retornar os mesmos valores."""
        monkeypatch.setattr("app.services.preferences.PREFS_FILE", workspace / "prefs.json")
        await client.put("/api/preferences/", json={"preferences": {"fontSize": 20}})
        res = await client.get("/api/preferences/")
        assert res.json()["fontSize"] == 20
