"""The CRM's request and response models.

Every error a person can see is in plain words, such as "Enter a name". Amounts are integer cents
in fields ending `_cents`.
"""

import re
from datetime import date, datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, model_validator
from pydantic_core import PydanticCustomError

from backend.crm.tables import NAME_LENGTH

StageName = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
StatusName = Literal["lead", "qualified", "customer"]
LoggedKind = Literal["note", "call", "email", "meeting"]
ActivityKind = Literal["note", "call", "email", "meeting", "stage_change", "status_change"]

# The message for each field when its value is missing or the wrong type. Validators below raise
# their own messages for the rest.
FIELD_MESSAGES = {
    "name": "Enter a name",
    "organization_id": "Choose an organization",
    "contact_id": "Choose a contact",
    "deal_id": "Choose a deal",
    "status": "Choose a status: lead, qualified or customer",
    "stage": "Choose a stage",
    "value_cents": "Enter a value in US dollars",
    "probability": "Enter a probability from 0 to 100",
    "close_date": "Enter a close date",
    "kind": "Choose a type: note, call, email or meeting",
    "description": "Enter a description",
    "occurred_at": "Enter when it happened",
    "follow_up_date": "Enter a follow-up date, or leave it empty",
    "follow_up_done": "Choose whether the follow-up is done",
    "email": "Enter an email address, such as name@company.example",
    "index": "Choose a place in the column",
}


def plain_error(message: str) -> PydanticCustomError:
    return PydanticCustomError("plain", "{message}", {"message": message})


def _name(value: Any) -> Any:
    if value is None or (isinstance(value, str) and not value.strip()):
        raise plain_error("Enter a name")
    if isinstance(value, str):
        value = value.strip()
        if len(value) > NAME_LENGTH:
            raise plain_error(f"Keep the name to {NAME_LENGTH} characters or fewer")
    return value


def _optional_text(value: Any) -> Any:
    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _email(value: Any) -> Any:
    value = _optional_text(value)
    if value is not None and (not isinstance(value, str) or not _EMAIL.match(value)):
        raise plain_error(FIELD_MESSAGES["email"])
    return value


# The largest deal value: $1 billion. Totals of many deals stay well inside what the database and
# the browser's numbers hold exactly.
MAX_VALUE_CENTS = 1_000_000_000 * 100


def _value_cents(value: Any) -> Any:
    if isinstance(value, bool) or not isinstance(value, int):
        if isinstance(value, float) and value.is_integer():
            value = int(value)
        else:
            raise plain_error("Enter the value in whole US dollars")
    if value < 0:
        raise plain_error("Enter a value of $0 or more")
    if value > MAX_VALUE_CENTS:
        raise plain_error("Enter a value of $1,000,000,000 or less")
    if value % 100 != 0:
        raise plain_error("Enter the value in whole US dollars")
    return value


def _probability(value: Any) -> Any:
    if value is None:
        return value
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 100:
        raise plain_error(FIELD_MESSAGES["probability"])
    return value


def _required(field: str):
    def check(value: Any) -> Any:
        if value is None:
            raise plain_error(FIELD_MESSAGES[field])
        return value

    return check


def _description(value: Any) -> Any:
    if value is None or (isinstance(value, str) and not value.strip()):
        raise plain_error("Enter a description")
    return value.strip() if isinstance(value, str) else value


Name = Annotated[str, BeforeValidator(_name)]
OptionalText = Annotated[str | None, BeforeValidator(_optional_text)]
Email = Annotated[str | None, BeforeValidator(_email)]
ValueCents = Annotated[int, BeforeValidator(_value_cents)]
Probability = Annotated[int | None, BeforeValidator(_probability)]
Description = Annotated[str, BeforeValidator(_description)]


def _kept(field: str) -> BeforeValidator:
    return BeforeValidator(_required(field))


# Fields an edit may leave out but can't clear. None stands only for "left out": changes() drops
# it, and each field's validator refuses a null that's sent.
NameEdit = Annotated[str | None, BeforeValidator(_name)]
ValueCentsEdit = Annotated[int | None, BeforeValidator(_value_cents)]
DescriptionEdit = Annotated[str | None, BeforeValidator(_description)]


class Input(BaseModel):
    model_config = ConfigDict(extra="ignore")

    def changes(self) -> dict[str, Any]:
        """Only the fields the request named."""
        return self.model_dump(exclude_unset=True)


# Requests ---------------------------------------------------------------------------------


class OrganizationCreate(Input):
    name: Name
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(Input):
    name: NameEdit = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactCreate(Input):
    name: Name
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    notes: OptionalText = None
    organization_id: int | None = None
    status: StatusName = "lead"


class ContactUpdate(Input):
    name: NameEdit = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    notes: OptionalText = None
    organization_id: int | None = None
    status: Annotated[StatusName | None, _kept("status")] = None


class DealCreate(Input):
    name: Name
    organization_id: Annotated[int, _kept("organization_id")]
    contact_id: int | None = None
    stage: StageName = "new"
    value_cents: ValueCents
    probability: Probability = None
    close_date: date | None = None
    lost_reason: OptionalText = None
    notes: OptionalText = None


class DealUpdate(Input):
    name: NameEdit = None
    organization_id: Annotated[int | None, _kept("organization_id")] = None
    contact_id: int | None = None
    stage: Annotated[StageName | None, _kept("stage")] = None
    value_cents: ValueCentsEdit = None
    probability: Probability = None
    close_date: Annotated[date | None, _kept("close_date")] = None
    lost_reason: OptionalText = None
    notes: OptionalText = None


class DealMove(Input):
    stage: StageName
    index: Annotated[int, Field(ge=0)] | None = None
    lost_reason: OptionalText = None


class ActivityCreate(Input):
    kind: LoggedKind
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None

    @model_validator(mode="after")
    def one_record(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise plain_error("Log the activity on one contact or one deal")
        return self


class ActivityUpdate(Input):
    kind: Annotated[LoggedKind | None, _kept("kind")] = None
    description: DescriptionEdit = None
    occurred_at: Annotated[datetime | None, _kept("occurred_at")] = None
    follow_up_date: date | None = None
    follow_up_done: Annotated[bool | None, _kept("follow_up_done")] = None


# Responses --------------------------------------------------------------------------------


class Stamped(BaseModel):
    """When a record was added and last changed, and by whom. A name is None for no one."""

    id: int
    created_at: datetime
    updated_at: datetime
    created_by_name: str | None
    updated_by_name: str | None


class OrganizationRow(Stamped):
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value_cents: int


class ContactRow(Stamped):
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    notes: str | None
    organization_id: int | None
    organization_name: str | None
    status: StatusName


class DealRow(Stamped):
    name: str
    organization_id: int
    organization_name: str
    contact_id: int | None
    contact_name: str | None
    stage: StageName
    value_cents: int
    probability: int
    expected_revenue_cents: int
    close_date: date
    lost_reason: str | None
    notes: str | None
    position: int
    furthest_stage: str
    is_late: bool


class OrganizationDetail(OrganizationRow):
    expected_revenue_cents: int
    contacts: list[ContactRow]
    deals: list[DealRow]


class ContactDetail(ContactRow):
    deals: list[DealRow]


class Activity(Stamped):
    kind: ActivityKind
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    organization_name: str | None
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_state: Literal["done", "overdue", "upcoming", "later"] | None
    from_value: str | None
    to_value: str | None
    is_system: bool


class DeleteImpact(BaseModel):
    name: str
    deal_count: int | None = None
    activity_count: int
    contact_count: int | None = None


class PipelineColumn(BaseModel):
    stage: StageName
    deals: list[DealRow]
    count: int
    value_cents: int
    expected_revenue_cents: int


class PipelineTotals(BaseModel):
    open_count: int
    open_value_cents: int
    expected_revenue_cents: int
    late_count: int


class Pipeline(BaseModel):
    columns: list[PipelineColumn]
    totals: PipelineTotals
    closed_since: date


class OpenFigures(BaseModel):
    count: int
    value_cents: int
    expected_revenue_cents: int
    late_count: int


class WonThisMonth(BaseModel):
    count: int
    value_cents: int


class WinRate(BaseModel):
    won: int
    closed: int
    percent: int | None


class MonthFigures(BaseModel):
    month: date
    won_count: int
    won_value_cents: int
    lost_count: int


class StageFigures(BaseModel):
    stage: StageName
    count: int
    value_cents: int
    expected_revenue_cents: int


class FunnelStage(BaseModel):
    stage: StageName
    count: int
    value_cents: int


class Dashboard(BaseModel):
    today: date
    open: OpenFigures
    won_this_month: WonThisMonth
    win_rate: WinRate
    months: list[MonthFigures]
    by_stage: list[StageFigures]
    funnel: list[FunnelStage]
    follow_ups: list[Activity]
    recent: list[Activity]
