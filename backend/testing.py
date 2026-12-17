"""Routes for the end-to-end tests. `main.py` mounts them only in test mode (ACCOUNTABLE_TEST_MODE=1)."""

from typing import Literal

from fastapi import APIRouter

from backend import seed
from backend.db import Conn

router = APIRouter(prefix="/test", tags=["testing"])


@router.post("/reset")
def reset(conn: Conn, size: Literal["small", "large"] = "small") -> dict[str, str]:
    """Replace every record with the sample data, or with the large data set."""
    seed.reset_data(conn, size)
    return {"status": "reset", "size": size}
