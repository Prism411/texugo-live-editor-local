import pytest
from pathlib import Path
from unittest.mock import AsyncMock, patch

from app.services.compiler import compile_latex


class TestCompileLatexValidation:
    """Testa validações do compiler antes de chamar Tectonic."""

    async def test_rejects_path_traversal(self, workspace: Path):
        """Path traversal deve retornar erro sem executar Tectonic."""
        result = await compile_latex("../../etc/passwd")
        assert result["success"] is False
        assert "Path traversal" in result["error"]

    async def test_rejects_non_tex_extension(self, workspace: Path):
        """Arquivo não-.tex deve retornar erro sem executar Tectonic."""
        (workspace / "readme.md").write_text("# hello")
        result = await compile_latex("readme.md")
        assert result["success"] is False
        assert ".tex" in result["error"]

    async def test_rejects_nonexistent_file(self, workspace: Path):
        """Arquivo .tex inexistente deve retornar erro claro."""
        result = await compile_latex("ghost.tex")
        assert result["success"] is False
        assert "not found" in result["error"].lower()

    async def test_rejects_pdf_extension(self, workspace: Path):
        """Arquivo .pdf não deve ser aceito para compilação."""
        (workspace / "output.pdf").write_bytes(b"%PDF-1.4")
        result = await compile_latex("output.pdf")
        assert result["success"] is False


class TestCompileLatexExecution:
    """Testa execução real do compiler com Tectonic mockado."""

    async def test_successful_compilation(self, workspace: Path):
        """Compilação bem-sucedida deve retornar pdf_path e success=True."""
        tex_file = workspace / "doc.tex"
        tex_file.write_text("\\documentclass{article}\\begin{document}Hello\\end{document}")

        mock_process = AsyncMock()
        mock_process.communicate.return_value = (b"output log", b"")
        mock_process.returncode = 0

        with patch("app.services.compiler.asyncio.create_subprocess_exec", return_value=mock_process):
            # simular pdf gerado
            (workspace / "doc.pdf").write_bytes(b"%PDF-1.4")
            result = await compile_latex("doc.tex")

        assert result["success"] is True
        assert result["pdf_path"] == "doc.pdf"
        assert result["output"] == "output log"
        assert result["return_code"] == 0

    async def test_failed_compilation(self, workspace: Path):
        """Falha do Tectonic deve retornar success=False com errors."""
        tex_file = workspace / "bad.tex"
        tex_file.write_text("\\invalid")

        mock_process = AsyncMock()
        mock_process.communicate.return_value = (b"", b"error: undefined control sequence")
        mock_process.returncode = 1

        with patch("app.services.compiler.asyncio.create_subprocess_exec", return_value=mock_process):
            result = await compile_latex("bad.tex")

        assert result["success"] is False
        assert result["pdf_path"] is None
        assert "undefined control sequence" in result["errors"]
        assert result["return_code"] == 1

    async def test_tectonic_called_with_correct_args(self, workspace: Path):
        """Tectonic deve ser chamado com -X compile e --outdir corretos."""
        tex_file = workspace / "main.tex"
        tex_file.write_text("content")

        mock_process = AsyncMock()
        mock_process.communicate.return_value = (b"", b"")
        mock_process.returncode = 1

        with patch("app.services.compiler.asyncio.create_subprocess_exec", return_value=mock_process) as mock_exec:
            await compile_latex("main.tex")

        mock_exec.assert_called_once()
        args = mock_exec.call_args[0]
        assert args[0] == "tectonic"
        assert args[1] == "-X"
        assert args[2] == "compile"
        assert str(tex_file) in args[3]

    async def test_compilation_in_subdirectory(self, workspace: Path):
        """Compilação em subdiretório deve usar o dir do .tex como workdir."""
        sub = workspace / "chapters"
        sub.mkdir()
        tex_file = sub / "ch1.tex"
        tex_file.write_text("content")

        mock_process = AsyncMock()
        mock_process.communicate.return_value = (b"ok", b"")
        mock_process.returncode = 0

        with patch("app.services.compiler.asyncio.create_subprocess_exec", return_value=mock_process) as mock_exec:
            (sub / "ch1.pdf").write_bytes(b"%PDF")
            result = await compile_latex("chapters/ch1.tex")

        assert result["success"] is True
        assert result["pdf_path"] == "chapters/ch1.pdf"
        kwargs = mock_exec.call_args[1]
        assert str(sub) == kwargs["cwd"]
