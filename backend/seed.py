"""`npm run seed`: reset the database to the sample data.

    npm run seed            asks first, and changes nothing unless you type yes
    npm run seed -- --yes   doesn't ask, on SQLite

On Postgres, where the whole team's data is, it asks for the database's host name instead of
"yes", and --yes doesn't skip that. Without a terminal to ask in, and without --yes on SQLite,
it stops and changes nothing.
"""

import argparse
import sys
from typing import TextIO

from sqlalchemy import Connection
from sqlalchemy.engine import make_url

from backend import db, settings
from backend.crm import sample_data as crm_sample_data

# Each area's sample data, in the order it loads. Each has clear(conn) and load(conn, size).
AREAS = [crm_sample_data]

PROMPT = "This replaces all your data with the sample data. Every change you've made will be lost. Type yes to continue: "
NO_TERMINAL = "No terminal to ask in, so nothing was changed. To reset without being asked, run: npm run seed -- --yes"
POSTGRES_PROMPT = "This replaces all the team's data in {host} with the sample data. Every change anyone has made will be lost. Type the database's host name to continue: "
POSTGRES_NO_TERMINAL = "No terminal to ask in, so nothing was changed. On the team's database, npm run seed always asks for the database's host name."


def clear_data(conn: Connection) -> None:
    for area in reversed(AREAS):
        area.clear(conn)


def load_sample_data(conn: Connection, size: str = "small") -> None:
    for area in AREAS:
        area.load(conn, size)


def reset_data(conn: Connection, size: str = "small") -> None:
    """Empty every table, then load each area's sample data, in one transaction."""
    clear_data(conn)
    load_sample_data(conn, size)


def postgres_host() -> str | None:
    """The host name in DATABASE_URL, when it's Postgres."""
    if not settings.is_postgres():
        return None
    return make_url(settings.database_url()).host or ""


def _confirmed(yes: bool, stdin: TextIO, stdout: TextIO) -> bool | None:
    """True to go on, False when the answer wasn't right, None with no terminal to ask in."""
    host = postgres_host()
    if host is None and yes:
        return True
    if not stdin.isatty():
        print(NO_TERMINAL if host is None else POSTGRES_NO_TERMINAL, file=stdout)
        return None
    prompt = PROMPT if host is None else POSTGRES_PROMPT.format(host=host)
    print(prompt, end="", file=stdout, flush=True)
    answer = stdin.readline().strip()
    if host is None:
        return answer.lower() == "yes"
    return bool(host) and answer == host


def main(
    argv: list[str] | None = None, stdin: TextIO | None = None, stdout: TextIO | None = None
) -> int:
    stdin = stdin or sys.stdin
    stdout = stdout or sys.stdout
    parser = argparse.ArgumentParser(
        prog="npm run seed", description="Reset the data to the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="reset without asking, on SQLite")
    args = parser.parse_args(argv)

    db.upgrade()

    confirmed = _confirmed(args.yes, stdin, stdout)
    if confirmed is None:
        return 1
    if not confirmed:
        print("Nothing was changed.", file=stdout)
        return 0

    with db.get_engine().begin() as conn:
        reset_data(conn)
    print("Done. The sample data is back.", file=stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
