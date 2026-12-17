from fastapi import APIRouter

from backend.crm import queries
from backend.crm.schemas import Pipeline
from backend.db import Conn

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("", response_model=Pipeline)
def get_pipeline(conn: Conn):
    """The board: open deals and the last 90 days of won and lost deals, in order, with the totals."""
    return queries.pipeline(conn)
