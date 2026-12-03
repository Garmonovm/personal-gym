"""Local backend without AWS: the real API on an in-memory store saved to backend/.devdata.json.

    python backend/devserver.py          # http://localhost:8787, frontend dev server proxies /api and /u
Auth is skipped (user "dev"); uploads go to backend/.devuploads; wishes are printed here.
"""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

sys.path.insert(0, str(Path(__file__).parent))
from app.api import Api, User  # noqa: E402
from app.store import MemoryStore  # noqa: E402

HERE = Path(__file__).parent
UPLOADS = HERE / ".devuploads"
PORT = 8787
STATIC: Path | None = None  # --static <dir>: also serve a built frontend (e.g. frontend/dist)
TYPES = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
         ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json"}


class DevAws:
    def presign_put(self, key: str, content_type: str) -> str:
        return f"/dev-upload/{key}"

    def send_wish_email(self, wish: dict, author_email: str) -> None:
        print(f"\n[wish email] from {author_email}: {wish['text']!r}, photos: {wish['photoKeys']}\n", flush=True)


API = Api(MemoryStore(str(HERE / ".devdata.json")), DevAws())
USER = User(sub="dev", email="dev@example.com", name="Тест")


class Handler(BaseHTTPRequestHandler):
    def _send(self, status: int, body: bytes, ctype: str = "application/json; charset=utf-8") -> None:
        self.send_response(status)
        self.send_header("content-type", ctype)
        self.send_header("access-control-allow-origin", "*")
        self.send_header("access-control-allow-headers", "authorization, content-type")
        self.send_header("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):  # noqa: N802
        self._send(204, b"")

    def _api(self):
        url = urlparse(self.path)
        length = int(self.headers.get("content-length") or 0)
        raw = self.rfile.read(length) if length else b""
        if url.path.startswith("/dev-upload/"):
            target = UPLOADS / url.path.removeprefix("/dev-upload/")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(raw)
            return self._send(200, b"{}")
        if url.path.startswith("/u/") and self.command == "GET":
            f = UPLOADS / url.path.lstrip("/")
            return self._send(200, f.read_bytes(), "image/jpeg") if f.exists() else self._send(404, b"")
        if STATIC and not url.path.startswith("/api/"):
            f = STATIC / url.path.lstrip("/")
            if not f.is_file() or url.path == "/config.json":
                if url.path == "/config.json" or "." in url.path.rsplit("/", 1)[-1]:
                    return self._send(404, b"")
                f = STATIC / "index.html"
            return self._send(200, f.read_bytes(), TYPES.get(f.suffix, "application/octet-stream"))
        body = json.loads(raw) if raw else {}
        status, payload = API.handle(USER, self.command, url.path, dict(parse_qsl(url.query)), body)
        self._send(status, json.dumps(payload, ensure_ascii=False).encode())

    do_GET = do_POST = do_PUT = do_DELETE = _api  # noqa: N815

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.command, self.path))


if __name__ == "__main__":
    if "--static" in sys.argv:
        STATIC = Path(sys.argv[sys.argv.index("--static") + 1]).resolve()
    print(f"dev API on http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
