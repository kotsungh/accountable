"""The one place the app asks what day and time it is.

Times are the computer's local time. Stored times are UTC. Tests fix the clock with `set_now`.
"""

from datetime import date, datetime, timezone

_fixed_now: datetime | None = None


def set_now(value: datetime | None) -> None:
    """Fix the clock at a moment, or pass None to follow the computer's clock again.

    A naive datetime is taken as local time.
    """
    global _fixed_now
    if value is not None and value.tzinfo is None:
        value = value.astimezone()
    _fixed_now = value


def now() -> datetime:
    """The local date and time, with its UTC offset."""
    if _fixed_now is not None:
        return _fixed_now.astimezone()
    return datetime.now().astimezone()


def today() -> date:
    """The local date."""
    return now().date()


def utc_now() -> datetime:
    return to_utc(now())


def to_utc(value: datetime) -> datetime:
    """Convert to UTC for storing. A naive datetime is taken as local time."""
    if value.tzinfo is None:
        value = value.astimezone()
    return value.astimezone(timezone.utc)


def from_stored(value: datetime | None) -> datetime | None:
    """A stored time, which some databases give back without its zone, as an aware UTC datetime."""
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def local_midnight_utc(day: date) -> datetime:
    """The start of a local day, in UTC. Used to compare stored times with local dates."""
    return to_utc(datetime(day.year, day.month, day.day))
