from pathlib import Path

from app.config import WORKSPACE_DIR, CORS_ORIGINS


class TestConfig:
    """Testa que a configuração centralizada está consistente."""

    def test_workspace_dir_is_path(self):
        """WORKSPACE_DIR deve ser um objeto Path."""
        assert isinstance(WORKSPACE_DIR, Path)

    def test_cors_origins_is_list(self):
        """CORS_ORIGINS deve ser uma lista de strings."""
        assert isinstance(CORS_ORIGINS, list)
        assert all(isinstance(o, str) for o in CORS_ORIGINS)

    def test_cors_origins_has_default(self):
        """CORS_ORIGINS deve ter pelo menos uma origin configurada."""
        assert len(CORS_ORIGINS) >= 1
