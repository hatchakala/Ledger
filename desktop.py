"""Launch Ledger in a native desktop window."""
import os
from pathlib import Path
import socket
import sys
import threading
import time


def resource_root() -> Path:
    """Find bundled files in a packaged app or in the source tree."""
    return Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))


def configure_data_directory() -> None:
    """Keep the database outside the application bundle."""
    data_dir = Path(os.environ.get(
        "LEDGER_DATA_DIR",
        Path.home() / "Library" / "Application Support" / "Ledger",
    )).expanduser().resolve()
    data_dir.mkdir(parents=True, exist_ok=True)
    os.environ["DATABASE_URL"] = f"sqlite:///{data_dir / 'expenses.db'}"


def main() -> None:
    configure_data_directory()

    import uvicorn
    import webview
    from fastapi import FastAPI
    from fastapi.staticfiles import StaticFiles
    from sqlmodel import Session, select

    from backend.database import create_db_and_tables, engine
    from backend.main import app as api
    from backend.models import Category

    create_db_and_tables()
    with Session(engine) as session:
        if not session.exec(select(Category)).first():
            for name in ("Food", "Clothes", "Gas", "Miscellaneous"):
                session.add(Category(name=name, monthly_budget=0))
            session.commit()

    assets = resource_root() / "frontend" / "dist"
    if not (assets / "index.html").is_file():
        raise RuntimeError("Build the frontend with npm run build before launching Ledger.")

    desktop_app = FastAPI()
    desktop_app.mount("/api", api)
    desktop_app.mount("/", StaticFiles(directory=assets, html=True), name="dashboard")

    # Reserve an available local port for the lifetime of the window.
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(("127.0.0.1", 0))
    sock.listen(128)
    port = sock.getsockname()[1]
    config = uvicorn.Config(desktop_app, log_config=None, access_log=False, lifespan="off")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
    thread.start()
    try:
        deadline = time.monotonic() + 15
        while not server.started:
            if not thread.is_alive() or time.monotonic() > deadline:
                raise RuntimeError("The local Ledger server could not start.")
            time.sleep(0.05)
        if "--check" in sys.argv:
            # Exercise the packaged assets and API without opening a window.
            from urllib.request import urlopen
            for path in ("/", "/api/categories", "/api/summary"):
                with urlopen(f"http://127.0.0.1:{port}{path}", timeout=5) as response:
                    if response.status != 200:
                        raise RuntimeError(f"Desktop check failed for {path}")
            return
        webview.create_window(
            "Ledger", f"http://127.0.0.1:{port}",
            width=1280, height=860, min_size=(760, 540),
        )
        webview.start()
    finally:
        server.should_exit = True
        thread.join(timeout=5)
        sock.close()


if __name__ == "__main__":
    main()
