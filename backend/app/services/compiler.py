"""Wrapper assíncrono para o compilador Tectonic.

Tectonic compila LaTeX sem precisar de uma instalação completa do TeX Live (~75MB vs ~4GB).
Usa `tectonic -X compile` que baixa automaticamente os pacotes necessários na primeira execução.
"""

import asyncio

from app import config
from app.services.path_utils import resolve_workspace_path, ensure_suffix


async def compile_latex(relative_path: str) -> dict:
    """Compila um .tex via Tectonic e retorna resultado + caminho do PDF gerado.

    O cwd do processo é definido como o diretório do .tex para que
    \\input{} e \\include{} relativos funcionem corretamente.
    """
    try:
        file_path = resolve_workspace_path(relative_path)
        ensure_suffix(file_path, ".tex")
    except ValueError as e:
        return {"success": False, "error": str(e)}

    if not file_path.exists():
        return {"success": False, "error": f"File not found: {relative_path}"}

    working_dir = file_path.parent
    pdf_name = file_path.stem + ".pdf"

    process = await asyncio.create_subprocess_exec(
        "tectonic", "-X", "compile",
        str(file_path),
        "--outdir", str(working_dir),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=str(working_dir),
    )

    # Timeout de 2 minutos evita que compilações travadas bloqueiem o servidor
    try:
        stdout, stderr = await asyncio.wait_for(process.communicate(), timeout=120)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        return {
            "success": False,
            "pdf_path": None,
            "output": "",
            "errors": "Compilação excedeu o limite de 2 minutos e foi cancelada.",
            "return_code": -1,
        }

    output = stdout.decode("utf-8", errors="replace")
    errors = stderr.decode("utf-8", errors="replace")

    pdf_path = working_dir / pdf_name
    success = process.returncode == 0 and pdf_path.exists()

    return {
        "success": success,
        "pdf_path": str(pdf_path.relative_to(config.WORKSPACE_DIR)) if success else None,
        "output": output,
        "errors": errors,
        "return_code": process.returncode,
    }
