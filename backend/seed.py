"""`npm run seed`: reset the database to the sample data.

    npm run seed            asks first, and changes nothing unless you type yes
    npm run seed -- --yes   doesn't ask

Without a terminal to ask in, and without --yes, it stops and changes nothing.
"""

import argparse
import sys
from typing import TextIO

from sqlalchemy import Connection

from backend import db
from backend.crm import sample_data as crm_sample_data

# Each area's sample data, in the order it loads. Each has clear(conn) and load(conn, size).
AREAS = [crm_sample_data]

PROMPT = "This replaces all your data with the sample data. Every change you've made will be lost. Type yes to continue: "
NO_TERMINAL = "No terminal to ask in, so nothing was changed. To reset without being asked, run: npm run seed -- --yes"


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


def main(
    argv: list[str] | None = None, stdin: TextIO | None = None, stdout: TextIO | None = None
) -> int:
    stdin = stdin or sys.stdin
    stdout = stdout or sys.stdout
    parser = argparse.ArgumentParser(
        prog="npm run seed", description="Reset the data to the sample data."
    )
    parser.add_argument("--yes", action="store_true", help="reset without asking")
    args = parser.parse_args(argv)

    db.upgrade()

    if not args.yes:
        if not stdin.isatty():
            print(NO_TERMINAL, file=stdout)
            return 1
        print(PROMPT, end="", file=stdout, flush=True)
        answer = stdin.readline()
        if answer.strip().lower() != "yes":
            print("Nothing was changed.", file=stdout)
            return 0

    with db.get_engine().begin() as conn:
        reset_data(conn)
    print("Done. The sample data is back.", file=stdout)
    return 0


if __name__ == "__main__":
    sys.exit(main())
