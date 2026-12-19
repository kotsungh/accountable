from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, insert, select, update

from backend import clock
from backend.auth import CurrentPerson
from backend.crm import queries, rules
from backend.crm.schemas import (
    DeleteImpact,
    OrganizationCreate,
    OrganizationDetail,
    OrganizationRow,
    OrganizationUpdate,
)
from backend.crm.tables import deals, organizations
from backend.db import Conn

router = APIRouter(prefix="/organizations", tags=["organizations"])

NOT_FOUND = "That organization doesn't exist. It may have been deleted."


def _found(conn, org_id: int) -> dict:
    org = queries.get_organization(conn, org_id)
    if org is None:
        raise HTTPException(404, NOT_FOUND)
    return org


@router.get("", response_model=list[OrganizationRow])
def list_organizations(conn: Conn):
    return queries.list_organizations(conn)


@router.get("/industries", response_model=list[str])
def list_industries(conn: Conn):
    return queries.industries(conn)


@router.post("", status_code=201, response_model=OrganizationDetail)
def create_organization(body: OrganizationCreate, conn: Conn, person: CurrentPerson):
    now = clock.utc_now()
    org_id = conn.execute(
        insert(organizations)
        .values(**body.model_dump(), created_at=now, updated_at=now, created_by=person.id)
        .returning(organizations.c.id)
    ).scalar_one()
    return _found(conn, org_id)


@router.get("/{org_id}", response_model=OrganizationDetail)
def get_organization(org_id: int, conn: Conn):
    return _found(conn, org_id)


@router.patch("/{org_id}", response_model=OrganizationDetail)
def update_organization(org_id: int, body: OrganizationUpdate, conn: Conn, person: CurrentPerson):
    _found(conn, org_id)
    changes = body.changes()
    if changes:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(**changes, updated_at=clock.utc_now(), updated_by=person.id)
        )
    return _found(conn, org_id)


@router.get("/{org_id}/delete-impact", response_model=DeleteImpact)
def organization_delete_impact(org_id: int, conn: Conn):
    impact = queries.organization_delete_impact(conn, org_id)
    if impact is None:
        raise HTTPException(404, NOT_FOUND)
    return impact


@router.delete("/{org_id}", status_code=204)
def delete_organization(org_id: int, conn: Conn):
    """Deletes its deals and their activities. Its contacts stay, with no organization.

    The columns its deals leave close up, as they do when one deal is deleted.
    """
    stages = (
        conn.execute(select(deals.c.stage).where(deals.c.organization_id == org_id).distinct())
        .scalars()
        .all()
    )
    if conn.execute(delete(organizations).where(organizations.c.id == org_id)).rowcount == 0:
        raise HTTPException(404, NOT_FOUND)
    for stage in stages:
        rules.close_up(conn, stage)
    return Response(status_code=204)
