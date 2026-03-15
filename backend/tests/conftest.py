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
from app.services import path_utils, file_manager  # noqa: E402

# atualizar config para apontar para o tmpdir
config.WORKSPACE_DIR = Path(_tmp)
path_utils.WORKSPACE_DIR = Path(_tmp)  # type: ignore


@pytest.fixture
def workspace(tmp_path: Path) -> Path:
    """Cria um workspace temporário e configura todos os módulos para usá-lo."""
    config.WORKSPACE_DIR = tmp_path
    path_utils.WORKSPACE_DIR = tmp_path  # type: ignore
    file_manager.WORKSPACE_DIR = tmp_path  # type: ignore
    return tmp_path


@pytest_asyncio.fixture
async def client(workspace: Path):
    """Cliente HTTP assíncrono para testar a API."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
