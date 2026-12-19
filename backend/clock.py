"""The one place the app asks what day and time it is.

"Local" means the time zone of the person asking: the browser sends it with every request as
`X-Time-Zone`, and `TimeZoneMiddleware` makes it this request's zone. Without one, or with one
the server doesn't know, it's UTC, so the server's own time zone never matters. Stored times are
UTC. Tests fix the clock with `set_now`.
"""

from collections.abc import Generator
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import UTC, date, datetime, tzinfo
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

TIME_ZONE_HEADER = "x-time-zone"

_zone: ContextVar[tzinfo] = ContextVar("time_zone", default=UTC)
_fixed_now: datetime | None = None


def zone_named(name: str | None) -> tzinfo:
    """The time zone with this IANA name, such as "Europe/Paris", or UTC if it isn't one."""
    if not name:
        return UTC
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return UTC


def zone() -> tzinfo:
    return _zone.get()


@contextmanager
def time_zone(name: str | None) -> Generator[None]:
    """Work in the named time zone until the block ends."""
    token = _zone.set(zone_named(name))
    try:
        yield
    finally:
        _zone.reset(token)


class TimeZoneMiddleware:
    """Makes each request's `X-Time-Zone` the zone its "today" is worked out in."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        name = next(
            (
                value.decode("latin-1")
                for key, value in scope["headers"]
                if key == TIME_ZONE_HEADER.encode()
            ),
            None,
        )
        with time_zone(name):
            await self.app(scope, receive, send)


def set_now(value: datetime | None) -> None:
    """Fix the clock at a moment, or pass None to follow the real clock again.

    A naive datetime is taken in whichever zone is local when the clock is read.
    """
    global _fixed_now
    _fixed_now = value


def local(value: datetime) -> datetime:
    """A moment in local time. A naive datetime is taken as local time already."""
    if value.tzinfo is None:
        return value.replace(tzinfo=zone())
    return value.astimezone(zone())


def now() -> datetime:
    """The local date and time, with its UTC offset."""
    if _fixed_now is not None:
        return local(_fixed_now)
    return datetime.now(zone())


def today() -> date:
    """The local date."""
    return now().date()


def local_date(at: datetime) -> date:
    """The local date of a moment."""
    return local(at).date()


def utc_now() -> datetime:
    return to_utc(now())


def to_utc(value: datetime) -> datetime:
    """Convert to UTC for storing. A naive datetime is taken as local time."""
    return local(value).astimezone(UTC)


def from_stored(value: datetime | None) -> datetime | None:
    """A stored time, which some databases give back without its zone, as an aware UTC datetime."""
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def local_midnight_utc(day: date) -> datetime:
    """The start of a local day, in UTC. Used to compare stored times with local dates."""
    return to_utc(datetime(day.year, day.month, day.day))
