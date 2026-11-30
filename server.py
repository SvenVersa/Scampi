#!/usr/bin/env python3
"""
StudyFlow back end
------------------
A small web server written with Python's standard library only (nothing to install).

What it does:
  1. Serves the front end (the files in ./public) at http://localhost:8000
  2. Provides a REST API that saves and loads all StudyFlow data:
       GET  /api/health  -> {"ok": true, ...}          (lets the front end detect the server)
       GET  /api/data    -> the saved data (JSON)
       PUT  /api/data    -> save the data (JSON body)
       POST /api/data    -> same as PUT (used by the browser when the page closes)
  3. Stores the data in data/studyflow.json (no database needed) and keeps
     one backup per day for the last 7 days in data/backups/.

Run it:   python server.py          (or: python server.py 8080 for another port)
Stop it:  Ctrl + C
"""
import json
import os
import shutil
import sys
import threading
import webbrowser
from datetime import date, datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VERSION = "3.0"
ROOT = Path(__file__).resolve().parent
PUBLIC_DIR = ROOT / "public"
DATA_DIR = ROOT / "data"
DATA_FILE = DATA_DIR / "studyflow.json"
BACKUP_DIR = DATA_DIR / "backups"
MAX_BODY_BYTES = 5 * 1024 * 1024  # refuse anything larger than 5 MB
KEEP_BACKUPS = 7
REQUIRED_LISTS = ("subjects", "tasks", "classes", "grades", "cards", "sessions")
write_lock = threading.Lock()


# ---------- storage helpers ----------
def read_data():
    """Return the saved data, or an empty dict if nothing has been saved yet."""
    if not DATA_FILE.exists():
        return {}
    try:
        with DATA_FILE.open("r", encoding="utf-8") as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return {}


def validate(data):
    """Basic shape check so a broken request can't wipe the save file."""
    if not isinstance(data, dict):
        return "Data must be a JSON object."
    for key in REQUIRED_LISTS:
        if not isinstance(data.get(key), list):
            return f'"{key}" must be a list.'
    if not isinstance(data.get("settings"), dict):
        return '"settings" must be an object.'
    return None


def daily_backup():
    """Copy the current save file to backups/YYYY-MM-DD.json once per day, keep the newest 7."""
    if not DATA_FILE.exists():
        return
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    target = BACKUP_DIR / f"{date.today().isoformat()}.json"
    if not target.exists():
        shutil.copy2(DATA_FILE, target)
    for old in sorted(BACKUP_DIR.glob("*.json"))[:-KEEP_BACKUPS]:
        old.unlink(missing_ok=True)


def write_data(data):
    """Write atomically: save to a temp file first, then replace, so a crash never corrupts the save."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with write_lock:
        daily_backup()
        tmp = DATA_FILE.with_suffix(".tmp")
        with tmp.open("w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
        os.replace(tmp, DATA_FILE)


# ---------- HTTP handler ----------
class StudyFlowHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC_DIR), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def route(self):
        return self.path.split("?", 1)[0].rstrip("/")

    def do_GET(self):
        path = self.route()
        if path == "/api/health":
            return self.send_json(200, {"ok": True, "app": "StudyFlow", "version": VERSION,
                                        "hasData": DATA_FILE.exists()})
        if path == "/api/data":
            return self.send_json(200, read_data())
        if path.startswith("/api/"):
            return self.send_json(404, {"ok": False, "error": "Unknown API route."})
        return super().do_GET()

    def do_PUT(self):
        if self.route() != "/api/data":
            return self.send_json(404, {"ok": False, "error": "Unknown API route."})
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY_BYTES:
            return self.send_json(413, {"ok": False, "error": "Body is empty or too large."})
        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self.send_json(400, {"ok": False, "error": "Body is not valid JSON."})
        problem = validate(data)
        if problem:
            return self.send_json(422, {"ok": False, "error": problem})
        write_data(data)
        return self.send_json(200, {"ok": True, "savedAt": datetime.now().isoformat(timespec="seconds")})

    do_POST = do_PUT  # navigator.sendBeacon can only POST

    def log_message(self, fmt, *args):
        # Keep the console quiet: only show API calls and errors.
        if "/api/" in self.path or (args and str(args[1])[:1] in "45"):
            sys.stderr.write(f"[{datetime.now():%H:%M:%S}] {fmt % args}\n")


def main():
    numbers = [a for a in sys.argv[1:] if a.isdigit()]
    port = int(numbers[0]) if numbers else 8000
    for attempt in range(10):  # if the port is busy, try the next one
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port + attempt), StudyFlowHandler)
            break
        except OSError:
            continue
    else:
        sys.exit(f"Could not find a free port starting at {port}.")
    url = f"http://localhost:{server.server_address[1]}"
    print(f"\n  StudyFlow is running at {url}")
    print(f"  Data file: {DATA_FILE}")
    print("  Press Ctrl+C to stop.\n")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Stopped. Your data is saved.")
        server.server_close()


if __name__ == "__main__":
    main()