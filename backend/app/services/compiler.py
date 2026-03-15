import asyncio
import os
from pathlib import Path

WORKSPACE_DIR = Path(os.getenv("WORKSPACE_DIR", "/workspace"))


async def compile_latex(relative_path: str) -> dict:
    """Compile a .tex file using Tectonic and return the result."""
    file_path = (WORKSPACE_DIR / relative_path).resolve()

    if not str(file_path).startswith(str(WORKSPACE_DIR)):
        return {"success": False, "error": "Path traversal not allowed"}

    if not file_path.exists():
        return {"success": False, "error": f"File not found: {relative_path}"}

    if not file_path.suffix == ".tex":
        return {"success": False, "error": "Only .tex files can be compiled"}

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
