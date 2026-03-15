import os
import tempfile
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# sobrescrever WORKSPACE_DIR antes de importar a app
_tmp = tempfile.mkdtemp()
os.environ["WORKSPACE_DIR"] = _tmp

from app.main import app  # noqa: E402
from app import config  # noqa: E402

config.WORKSPACE_DIR = Path(_tmp)


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    """Cria um workspace temporário como fonte única de verdade para config.WORKSPACE_DIR."""
    config.WORKSPACE_DIR = tmp_path
    return tmp_path


@pytest_asyncio.fixture
async def client(workspace: Path):
    """Cliente HTTP assíncrono para testes de integração."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
