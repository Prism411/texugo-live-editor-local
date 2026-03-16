"""Configuração centralizada — variáveis de ambiente com fallbacks para dev local."""

import os
import socket
from pathlib import Path

WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", "/workspace"))

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

# --- Collaboration ---
COLLAB_ENABLED = os.getenv("COLLAB_ENABLED", "false").lower() in ("true", "1", "yes")

def _detect_lan_ip() -> str:
    """Auto-detecta IP LAN do host (primeiro IPv4 não-loopback)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"

COLLAB_HOST_IP = os.getenv("COLLAB_HOST_IP", "") or _detect_lan_ip()
