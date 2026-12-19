from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, select

from backend.auth import CurrentPerson
from backend.crm import queries, rules
from backend.crm.schemas import Activity, DealCreate, DealMove, DealRow, DealUpdate, DeleteImpact
from backend.crm.tables import deals
from backend.db import Conn
from backend.errors import FieldError

router = APIRouter(prefix="/deals", tags=["deals"])

NOT_FOUND = "That deal doesn't exist. It may have been deleted."


def _found(conn, deal_id: int) -> dict:
    deal = queries.get_deal(conn, deal_id)
    if deal is None:
        raise HTTPException(404, NOT_FOUND)
    return deal


def _check_links(conn, values: dict) -> None:
    if "organization_id" in values and not queries.organization_exists(
        conn, values["organization_id"]
    ):
        raise FieldError("organization_id", "Choose an organization")
    contact_id = values.get("contact_id")
    if contact_id is not None and not queries.contact_exists(conn, contact_id):
        raise FieldError("contact_id", "Choose a contact from the list, or leave it empty")


@router.get("", response_model=list[DealRow])
def list_deals(conn: Conn):
    return queries.list_deals(conn)


@router.post("", status_code=201, response_model=DealRow)
def create_deal(body: DealCreate, conn: Conn, person: CurrentPerson):
    values = body.model_dump()
    _check_links(conn, values)
    return _found(conn, rules.create_deal(conn, values, by=person.id))


@router.get("/{deal_id}", response_model=DealRow)
def get_deal(deal_id: int, conn: Conn):
    return _found(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealRow)
def update_deal(deal_id: int, body: DealUpdate, conn: Conn, person: CurrentPerson):
    """Edits a deal. A change of stage follows the move rules."""
    _found(conn, deal_id)
    changes = body.changes()
    _check_links(conn, changes)
    rules.edit_deal(conn, deal_id, changes, by=person.id)
    return _found(conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealRow)
def move_deal(deal_id: int, body: DealMove, conn: Conn, person: CurrentPerson):
    """Moves a deal to a stage, and to a place in its column (the top when no index is given)."""
    if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise HTTPException(404, NOT_FOUND)
    rules.move_deal(conn, deal_id, body.stage, body.index, body.lost_reason, by=person.id)
    return _found(conn, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[Activity])
def deal_timeline(deal_id: int, conn: Conn):
    _found(conn, deal_id)
    return queries.deal_timeline(conn, deal_id)


@router.get("/{deal_id}/delete-impact", response_model=DeleteImpact)
def deal_delete_impact(deal_id: int, conn: Conn):
    impact = queries.deal_delete_impact(conn, deal_id)
    if impact is None:
        raise HTTPException(404, NOT_FOUND)
    return impact


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, conn: Conn):
    """Deletes its activities, including its changes of stage. The others in its column close up."""
    row = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).first()
    if row is None:
        raise HTTPException(404, NOT_FOUND)
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    rules.close_up(conn, row.stage)
    return Response(status_code=204)
