"""Version tracking por arquivo para detecção de conflitos.

Cada arquivo tem um version counter monotônico + hash do conteúdo.
Quando o frontend faz save com `base_version`, o backend verifica se
a versão divergiu — se sim, retorna 409 Conflict.
"""

import hashlib
from dataclasses import dataclass


@dataclass
class DocumentVersion:
    version: int = 0
    content_hash: str = ""


class DocumentStore:
    def __init__(self):
        self._versions: dict[str, DocumentVersion] = {}

    def get_version(self, path: str) -> DocumentVersion:
        if path not in self._versions:
            self._versions[path] = DocumentVersion()
        return self._versions[path]

    def update_version(self, path: str, content: str) -> int:
        """Incrementa versão e atualiza hash. Retorna a nova versão."""
        doc = self.get_version(path)
        doc.version += 1
        doc.content_hash = hashlib.md5(content.encode("utf-8")).hexdigest()
        return doc.version

    def check_conflict(self, path: str, base_version: int) -> bool:
        """Retorna True se há conflito (versão atual != base_version)."""
        doc = self.get_version(path)
        return doc.version != base_version and doc.version > 0

    def update_version_from_disk(self, path: str, content: str) -> int:
        """Atualiza versão quando o arquivo foi modificado externamente (fora da API).

        Chamado pelo file_watcher para manter o version counter em sincronia com o disco.
        Isso garante que saves com base_version stale sejam rejeitados com 409.
        """
        return self.update_version(path, content)

    def remove(self, path: str):
        self._versions.pop(path, None)


doc_store = DocumentStore()
