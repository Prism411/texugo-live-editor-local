import asyncio

from app.config import WORKSPACE_DIR
from app.services.path_utils import resolve_workspace_path, ensure_suffix


async def compile_latex(relative_path: str) -> dict:
    """Compila um arquivo .tex usando Tectonic e retorna o resultado."""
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
        "tectonic",
        "-X",
        "compile",
        str(file_path),
        "--outdir",
        str(working_dir),
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        cwd=str(working_dir),
    )

    stdout, stderr = await process.communicate()

    output = stdout.decode("utf-8", errors="replace")
    errors = stderr.decode("utf-8", errors="replace")

    pdf_path = working_dir / pdf_name
    success = process.returncode == 0 and pdf_path.exists()

    return {
        "success": success,
        "pdf_path": str(pdf_path.relative_to(WORKSPACE_DIR)) if success else None,
        "output": output,
        "errors": errors,
        "return_code": process.returncode,
    }
