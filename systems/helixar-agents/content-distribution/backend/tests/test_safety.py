import ast
from pathlib import Path


def test_backend_has_no_http_clients_or_socket_imports():
    forbidden = {"requests", "httpx", "aiohttp", "socket", "urllib"}
    for path in Path("backend/app").rglob("*.py"):
        tree = ast.parse(path.read_text())
        imports = {
            n.names[0].name.split(".")[0]
            for n in ast.walk(tree)
            if isinstance(n, (ast.Import, ast.ImportFrom)) and getattr(n, "names", None)
        }
        assert not imports & forbidden, f"{path}: forbidden network import"


def test_synthetic_evidence_urls_only():
    for path in Path("backend/app").rglob("*.py"):
        text = path.read_text()
        assert "https://" not in text or ".invalid" in text
