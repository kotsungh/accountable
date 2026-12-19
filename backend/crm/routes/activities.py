from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, insert, select, update

from backend import clock
from backend.auth import CurrentPerson
from backend.crm import queries
from backend.crm.schemas import Activity, ActivityCreate, ActivityUpdate
from backend.crm.tables import SYSTEM_KINDS, activities
from backend.db import Conn
from backend.errors import FieldError

router = APIRouter(prefix="/activities", tags=["activities"])

NOT_FOUND = "That activity doesn't exist. It may have been deleted."
WRITTEN_BY_ACCOUNTABLE = "Accountable wrote this entry, so it can't be changed or deleted."


def _logged(conn, activity_id: int) -> None:
    """404 if it's missing, 409 if Accountable wrote it."""
    kind = conn.execute(
        select(activities.c.kind).where(activities.c.id == activity_id)
    ).scalar_one_or_none()
    if kind is None:
        raise HTTPException(404, NOT_FOUND)
    if kind in SYSTEM_KINDS:
        raise HTTPException(409, WRITTEN_BY_ACCOUNTABLE)


@router.post("", status_code=201, response_model=Activity)
def log_activity(body: ActivityCreate, conn: Conn, person: CurrentPerson):
    if body.contact_id is not None and not queries.contact_exists(conn, body.contact_id):
        raise FieldError("contact_id", "Choose a contact")
    if body.deal_id is not None and queries.get_deal(conn, body.deal_id) is None:
        raise FieldError("deal_id", "Choose a deal")
    now = clock.utc_now()
    values = body.model_dump()
    values["occurred_at"] = clock.to_utc(body.occurred_at) if body.occurred_at else now
    activity_id = conn.execute(
        insert(activities)
        .values(
            **values,
            follow_up_done=False,
            created_at=now,
            updated_at=now,
            created_by=person.id,
        )
        .returning(activities.c.id)
    ).scalar_one()
    return queries.get_activity(conn, activity_id)


@router.patch("/{activity_id}", response_model=Activity)
def update_activity(activity_id: int, body: ActivityUpdate, conn: Conn, person: CurrentPerson):
    """Edits a logged activity, including marking its follow-up done."""
    _logged(conn, activity_id)
    changes = body.changes()
    if "occurred_at" in changes:
        changes["occurred_at"] = clock.to_utc(changes["occurred_at"])
    if changes:
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(**changes, updated_at=clock.utc_now(), updated_by=person.id)
        )
    return queries.get_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, conn: Conn):
    _logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
