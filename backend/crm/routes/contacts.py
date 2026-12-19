from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, insert, update

from backend import clock
from backend.auth import CurrentPerson
from backend.crm import queries
from backend.crm.schemas import (
    Activity,
    ContactCreate,
    ContactDetail,
    ContactRow,
    ContactUpdate,
    DeleteImpact,
)
from backend.crm.tables import contacts
from backend.db import Conn
from backend.errors import FieldError

router = APIRouter(prefix="/contacts", tags=["contacts"])

NOT_FOUND = "That contact doesn't exist. They may have been deleted."


def _found(conn, contact_id: int) -> dict:
    contact = queries.get_contact(conn, contact_id)
    if contact is None:
        raise HTTPException(404, NOT_FOUND)
    return contact


def _check_organization(conn, values: dict) -> None:
    org_id = values.get("organization_id")
    if org_id is not None and not queries.organization_exists(conn, org_id):
        raise FieldError(
            "organization_id", "Choose an organization from the list, or leave it empty"
        )


@router.get("", response_model=list[ContactRow])
def list_contacts(conn: Conn):
    return queries.list_contacts(conn)


@router.post("", status_code=201, response_model=ContactDetail)
def create_contact(body: ContactCreate, conn: Conn, person: CurrentPerson):
    values = body.model_dump()
    _check_organization(conn, values)
    now = clock.utc_now()
    contact_id = conn.execute(
        insert(contacts)
        .values(**values, created_at=now, updated_at=now, created_by=person.id)
        .returning(contacts.c.id)
    ).scalar_one()
    return _found(conn, contact_id)


@router.get("/{contact_id}", response_model=ContactDetail)
def get_contact(contact_id: int, conn: Conn):
    return _found(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactDetail)
def update_contact(contact_id: int, body: ContactUpdate, conn: Conn, person: CurrentPerson):
    _found(conn, contact_id)
    changes = body.changes()
    _check_organization(conn, changes)
    if changes:
        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(**changes, updated_at=clock.utc_now(), updated_by=person.id)
        )
    return _found(conn, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[Activity])
def contact_timeline(contact_id: int, conn: Conn):
    _found(conn, contact_id)
    return queries.contact_timeline(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=DeleteImpact)
def contact_delete_impact(contact_id: int, conn: Conn):
    impact = queries.contact_delete_impact(conn, contact_id)
    if impact is None:
        raise HTTPException(404, NOT_FOUND)
    return impact


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, conn: Conn):
    """Deletes the activities logged on them. Their deals stay, with no main contact."""
    if conn.execute(delete(contacts).where(contacts.c.id == contact_id)).rowcount == 0:
        raise HTTPException(404, NOT_FOUND)
    return Response(status_code=204)
