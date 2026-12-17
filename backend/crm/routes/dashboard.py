from fastapi import APIRouter

from backend.crm import queries
from backend.crm.schemas import Dashboard
from backend.db import Conn

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=Dashboard)
def get_dashboard(conn: Conn):
    """Every dashboard figure."""
    return queries.dashboard(conn)
