"""Keep integration tests isolated from local estate data and photos."""
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
_workspace = tempfile.TemporaryDirectory()
_root = Path(_workspace.name)
os.environ["DATABASE_URL"] = f"sqlite:///{(_root / 'test.db').as_posix()}"

from app.config import settings

settings.UPLOAD_DIR = _root / "uploads"
for folder in ("raw", "annotated"):
    (settings.UPLOAD_DIR / folder).mkdir(parents=True)


def pytest_sessionfinish(session, exitstatus):
    from app.database import engine
    engine.dispose()
    _workspace.cleanup()
