from fastapi import APIRouter

from backend.crm import search as finder
from backend.crm.search import SearchResults
from backend.db import Conn

router = APIRouter(prefix="/search", tags=["search"])


@router.get("", response_model=SearchResults)
def search(conn: Conn, q: str = ""):
    """Up to 5 organizations, contacts and deals whose names contain the text, and how many in all."""
    return finder.search(conn, q)
