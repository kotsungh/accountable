"""One router holding every CRM route. `backend/main.py` includes it under /api."""

from fastapi import APIRouter

from backend.crm.routes import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    pipeline,
    search,
)
from backend.crm.schemas import FIELD_MESSAGES

router = APIRouter()
for module in (organizations, contacts, deals, activities, pipeline, dashboard, search):
    router.include_router(module.router)

field_messages = FIELD_MESSAGES
