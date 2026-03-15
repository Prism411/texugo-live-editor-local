import pytest
from pathlib import Path

from app.services.file_manager import get_file_tree, read_file, write_file


class TestGetFileTree:
    """Testa listagem de arquivos do workspace."""

    def test_empty_workspace(self, workspace: Path):
        """Workspace vazio deve retornar lista vazia."""
        tree = get_file_tree()
        assert tree == []

    def test_single_file(self, workspace: Path):
        """Um arquivo deve aparecer na árvore."""
        (workspace / "main.tex").write_text("hello")
        tree = get_file_tree()
        assert len(tree) == 1
        assert tree[0]["name"] == "main.tex"
        assert tree[0]["type"] == "file"
        assert tree[0]["path"] == "main.tex"

    def test_directory_with_children(self, workspace: Path):
        """Diretório com arquivos deve ter children recursivos."""
        (workspace / "src").mkdir()
        (workspace / "src" / "cap1.tex").write_text("cap1")
        tree = get_file_tree()
        assert len(tree) == 1
        assert tree[0]["name"] == "src"
        assert tree[0]["type"] == "directory"
        assert len(tree[0]["children"]) == 1
        assert tree[0]["children"][0]["name"] == "cap1.tex"

    def test_hidden_files_excluded(self, workspace: Path):
        """Arquivos começando com . devem ser ignorados."""
        (workspace / ".git").mkdir()
        (workspace / "main.tex").write_text("hello")
        tree = get_file_tree()
        assert len(tree) == 1
        assert tree[0]["name"] == "main.tex"

    def test_sorted_alphabetically(self, workspace: Path):
        """Arquivos devem ser ordenados alfabeticamente."""
        (workspace / "z.tex").write_text("z")
        (workspace / "a.tex").write_text("a")
        (workspace / "m.tex").write_text("m")
        tree = get_file_tree()
        names = [node["name"] for node in tree]
        assert names == ["a.tex", "m.tex", "z.tex"]


class TestReadFile:
    """Testa leitura de conteúdo de arquivos."""

    def test_read_existing_file(self, workspace: Path):
        """Deve ler o conteúdo correto de um arquivo existente."""
        (workspace / "doc.tex").write_text("\\documentclass{article}")
        content = read_file("doc.tex")
        assert content == "\\documentclass{article}"

    def test_read_utf8_content(self, workspace: Path):
        """Deve suportar conteúdo UTF-8 (acentos, etc)."""
        (workspace / "doc.tex").write_text("São Paulo — café")
        content = read_file("doc.tex")
        assert "São Paulo" in content
        assert "café" in content

    def test_read_nonexistent_raises(self, workspace: Path):
        """Arquivo inexistente deve levantar FileNotFoundError."""
        with pytest.raises(FileNotFoundError):
            read_file("nao_existe.tex")

    def test_read_path_traversal_raises(self, workspace: Path):
        """Tentativa de path traversal deve levantar ValueError."""
        with pytest.raises(ValueError, match="Path traversal"):
            read_file("../../etc/passwd")


class TestWriteFile:
    """Testa escrita de conteúdo em arquivos."""

    def test_write_new_file(self, workspace: Path):
        """Deve criar arquivo novo com o conteúdo correto."""
        write_file("new.tex", "\\begin{document}")
        content = (workspace / "new.tex").read_text()
        assert content == "\\begin{document}"

    def test_write_creates_parent_dirs(self, workspace: Path):
        """Deve criar diretórios pai automaticamente."""
        write_file("sub/dir/deep.tex", "content")
        assert (workspace / "sub" / "dir" / "deep.tex").exists()
        assert (workspace / "sub" / "dir" / "deep.tex").read_text() == "content"

    def test_write_overwrites_existing(self, workspace: Path):
        """Deve sobrescrever arquivo existente."""
        (workspace / "doc.tex").write_text("old")
        write_file("doc.tex", "new")
        assert (workspace / "doc.tex").read_text() == "new"

    def test_write_path_traversal_raises(self, workspace: Path):
        """Tentativa de path traversal na escrita deve ser bloqueada."""
        with pytest.raises(ValueError, match="Path traversal"):
            write_file("../../evil.txt", "hacked")
