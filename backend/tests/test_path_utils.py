import pytest
from pathlib import Path

from app.services.path_utils import resolve_workspace_path, ensure_suffix


class TestResolveWorkspacePath:
    """Testa resolução de paths e proteção contra path traversal."""

    def test_resolve_valid_path(self, workspace: Path):
        """Um path relativo válido deve resolver para dentro do workspace."""
        (workspace / "test.tex").touch()
        result = resolve_workspace_path("test.tex")
        assert result == workspace / "test.tex"

    def test_resolve_nested_path(self, workspace: Path):
        """Paths em subdiretórios devem funcionar normalmente."""
        subdir = workspace / "chapters"
        subdir.mkdir()
        (subdir / "intro.tex").touch()
        result = resolve_workspace_path("chapters/intro.tex")
        assert result == subdir / "intro.tex"

    def test_reject_path_traversal_parent(self, workspace: Path):
        """Path traversal com .. deve ser rejeitado."""
        with pytest.raises(ValueError, match="Path traversal"):
            resolve_workspace_path("../../etc/passwd")

    def test_reject_path_traversal_absolute(self, workspace: Path):
        """Path absoluto tentando escapar deve ser rejeitado."""
        with pytest.raises(ValueError, match="Path traversal"):
            resolve_workspace_path("/etc/passwd")

    def test_resolve_nonexistent_file(self, workspace: Path):
        """Path que não existe ainda deve resolver sem erro (para escrita)."""
        result = resolve_workspace_path("new_file.tex")
        assert result.parent == workspace


class TestEnsureSuffix:
    """Testa validação de extensão de arquivo."""

    def test_valid_tex_suffix(self):
        """Arquivo .tex deve passar na validação."""
        ensure_suffix(Path("doc.tex"), ".tex")

    def test_valid_pdf_suffix(self):
        """Arquivo .pdf deve passar na validação."""
        ensure_suffix(Path("doc.pdf"), ".pdf")

    def test_invalid_suffix_raises(self):
        """Extensão errada deve levantar ValueError."""
        with pytest.raises(ValueError, match="Expected .tex"):
            ensure_suffix(Path("doc.pdf"), ".tex")

    def test_no_suffix_raises(self):
        """Arquivo sem extensão deve levantar ValueError."""
        with pytest.raises(ValueError, match="Expected .tex"):
            ensure_suffix(Path("Makefile"), ".tex")
