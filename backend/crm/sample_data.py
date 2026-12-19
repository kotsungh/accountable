"""The CRM's sample data: a small company selling business software and services.

Made from a fixed random seed, so it's the same every time, with dates relative to today.
Every deal starts at New and goes through `rules.move_deal`, so its timeline and
`furthest_stage` are right. The companies and people are invented, and their websites and
emails use the reserved `.example` domain.

`load_large` makes 3,000 of each record for the speed tests, from the same name lists. It writes
rows in bulk instead of moving each deal one by one, which would take minutes.
"""

import random
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import Connection, delete, insert, select, update

from backend import clock
from backend.crm import rules
from backend.crm.tables import activities, contacts, deals, organizations

SEED = 20261216

# name, industry, notes
ORGANIZATIONS: list[tuple[str, str, str]] = [
    (
        "Harbour Logistics",
        "Logistics",
        "Three depots on the east coast. Renews support every January.",
    ),
    (
        "Kestrel Pharmacies",
        "Healthcare",
        "Regional chain of 40 pharmacies, growing by about five a year.",
    ),
    (
        "Brightwater Clinics",
        "Healthcare",
        "Six outpatient clinics. Moving patient records off paper this year.",
    ),
    ("Northgate Freight", "Logistics", "Long-haul freight. Runs its own fleet of 120 trucks."),
    (
        "Stonebridge Builders",
        "Construction",
        "Commercial builder with about 15 sites open at any time.",
    ),
    ("Calder & Finch Retail", "Retail", "Homeware stores and a busy online shop."),
    (
        "Alder Health Group",
        "Healthcare",
        "Private hospital group. Buys through a central procurement team.",
    ),
    (
        "Granite Point Logistics",
        "Logistics",
        "Warehousing for retail clients. Peak season is October to December.",
    ),
    (
        "Meridian Credit Union",
        "Financial services",
        "Member-owned credit union with 60,000 members.",
    ),
    (
        "Westmark Hospitality",
        "Hospitality",
        "Conference hotels. Decisions go through the general manager.",
    ),
    (
        "Juniper Academy",
        "Education",
        "Independent school, 900 pupils. Budget year starts in September.",
    ),
    (
        "Copperline Manufacturing",
        "Manufacturing",
        "Makes copper fittings. Two plants and a distribution center.",
    ),
    ("Orchard Lane Hotels", "Hospitality", "Boutique hotels in four cities."),
    (
        "Fernhill Manufacturing",
        "Manufacturing",
        "Packaging maker. Cautious buyer, but loyal once signed.",
    ),
    ("Linden Grove Schools", "Education", "Group of five primary schools sharing one IT team."),
]

# name, job title, organization index (None for no organization)
CONTACTS: list[tuple[str, str, int | None]] = [
    ("Sam Adeyemi", "Operations director", 0),
    ("Maria Lopez", "Head of procurement", 0),
    ("Tom Okafor", "IT manager", 0),
    ("Aisha Karim", "Chief operating officer", 1),
    ("Lucas Meyer", "Store systems lead", 1),
    ("Grace Whitaker", "Finance director", 1),
    ("Priya Raman", "Practice manager", 2),
    ("Daniel Ortiz", "Head of IT", 2),
    ("Emily Shaw", "Clinic administrator", 2),
    ("Ethan Park", "Fleet manager", 3),
    ("Nadia Haddad", "Operations analyst", 3),
    ("Ruth Mensah", "Chief financial officer", 3),
    ("Chris Doyle", "Project director", 4),
    ("Hana Sato", "Site systems coordinator", 4),
    ("Paul Nguyen", "Estimator", 4),
    ("Olivia Brennan", "Retail operations manager", 5),
    ("Marcus Bell", "Head of e-commerce", 5),
    ("Leah Novak", "Buyer", 5),
    ("Olivia Chen", "Director of operations", 6),
    ("Victor Alvarez", "IT director", 6),
    ("Sophie Turner", "Procurement lead", 6),
    ("Ben Foster", "Warehouse manager", 7),
    ("Imani Brooks", "Operations director", 7),
    ("Elena Petrova", "Head of member services", 8),
    ("James Holt", "Chief technology officer", 8),
    ("Kwame Asante", "Compliance manager", 8),
    ("Isabel Cruz", "General manager", 9),
    ("Oliver Grant", "Revenue manager", 9),
    ("Chloe Martin", "Events manager", 9),
    ("Fatima Noor", "Business manager", 10),
    ("Henry Lewis", "Head of IT", 10),
    ("Rosa Delgado", "Plant manager", 11),
    ("Arjun Mehta", "Supply chain lead", 11),
    ("Claire Dubois", "Finance manager", 11),
    ("Zoe Hart", "Operations manager", 12),
    ("Mateo Rossi", "Guest services director", 12),
    ("Nora Quinn", "Purchasing manager", 13),
    ("Liam Walsh", "Production planner", 13),
    ("Yuki Tanaka", "Quality lead", 13),
    ("Megan Price", "Director of finance", 14),
    ("Samuel Reed", "Network manager", 14),
    ("David Kim", "Deputy head", 14),
    ("Hannah Whitfield", "Independent consultant", None),
    ("Jonas Berg", "Freelance IT adviser", None),
    ("Amara Obi", "Founder", None),
]

# name, organization index, main contact's name (or None), final stage, value in dollars,
# and for closed deals how many days ago they closed, and for lost deals the reason.
DealPlan = tuple[str, int, str | None, str, int, int | None, str | None]
DEALS: list[DealPlan] = [
    ("Patient portal licences", 2, "Priya Raman", "new", 36_000, None, None),
    ("Route planning pilot", 3, "Ethan Park", "new", 18_500, None, None),
    ("POS onboarding", 5, "Leah Novak", "new", 9_000, None, None),
    ("Staff portal licences", 14, None, "new", 27_000, None, None),
    ("Support contract", 12, "Zoe Hart", "new", 14_000, None, None),
    ("Warehouse licence expansion", 0, "Sam Adeyemi", "qualified", 64_000, None, None),
    ("Site reporting onboarding", 4, "Chris Doyle", "qualified", 22_000, None, None),
    ("Compliance suite licences", 8, "Elena Petrova", "qualified", 88_000, None, None),
    ("Support renewal", 13, "Nora Quinn", "qualified", 16_500, None, None),
    ("Inventory licences", 1, "Lucas Meyer", "qualified", 41_000, None, None),
    ("Scheduling platform", 6, "Olivia Chen", "proposal", 120_000, None, None),
    ("Ecommerce onboarding", 5, None, "proposal", 28_000, None, None),
    ("Fleet licences, 25 seats", 7, "Ben Foster", "proposal", 47_500, None, None),
    ("Annual licences", 10, "Henry Lewis", "proposal", 19_000, None, None),
    ("Onboarding and training", 11, "Rosa Delgado", "proposal", 33_500, None, None),
    ("Store rollout", 1, "Aisha Karim", "negotiation", 72_000, None, None),
    ("Support renewal 2027", 0, "Maria Lopez", "negotiation", 38_000, None, None),
    ("Records licences, 40 seats", 2, "Daniel Ortiz", "negotiation", 72_000, None, None),
    ("Booking suite", 9, "Isabel Cruz", "negotiation", 69_000, None, None),
    ("Support contract 2027", 5, "Olivia Brennan", "won", 38_000, 8, None),
    ("Onboarding package", 6, "Victor Alvarez", "won", 72_500, 25, None),
    ("Project tracking licences", 4, "Paul Nguyen", "won", 45_000, 45, None),
    ("Pharmacy licences, 60 seats", 1, "Grace Whitaker", "won", 118_000, 70, None),
    ("Member portal licences", 8, "James Holt", "won", 86_000, 105, None),
    ("Production planning suite", 11, "Arjun Mehta", "won", 54_000, 140, None),
    ("Guest app onboarding", 12, "Mateo Rossi", "won", 23_500, 175, None),
    ("Fleet tracking licences", 3, "Ruth Mensah", "won", 61_000, 215, None),
    ("Campus licences", 10, "Fatima Noor", "won", 31_000, 260, None),
    ("Support contract 2026", 0, "Tom Okafor", "won", 12_000, 320, None),
    ("Guest app licences", 12, "Zoe Hart", "lost", 21_000, 20, "Budget moved to next year"),
    ("Telematics integration", 3, "Nadia Haddad", "lost", 54_000, 50, "Chose a cheaper supplier"),
    ("Quality tracking pilot", 13, "Yuki Tanaka", "lost", 8_500, 80, None),
    (
        "Classroom devices support",
        14,
        None,
        "lost",
        15_000,
        120,
        "Went with their existing provider",
    ),
    ("Event booking licences", 9, "Chloe Martin", "lost", 26_000, 190, "Project put on hold"),
    ("Lab systems onboarding", 6, "Sophie Turner", "lost", 42_000, 280, None),
]

# The open deals that are running late, by name.
LATE_DEALS = {"Support renewal", "Annual licences", "Booking suite"}

# The final statuses the contacts end with. Won deals make their contacts customers.
STATUS_TARGETS = {"lead": 18, "qualified": 12, "customer": 15}

LOGGED_TEXT: dict[str, list[str]] = {
    "call": [
        "Called {first} about the renewal terms",
        "Quick call to check on the rollout timeline",
        "Intro call with {first}",
        "Called to confirm the seat count",
        "Walked {first} through the pricing",
        "Asked about adding 15 more seats",
    ],
    "email": [
        "Sent the proposal and price sheet",
        "Emailed the onboarding checklist",
        "Sent the case study from a similar customer",
        "Followed up on the signed order form",
        "Shared the security questionnaire answers",
    ],
    "meeting": [
        "Product demo for the operations team",
        "Pricing review with their finance team",
        "Kickoff meeting for onboarding",
        "Quarterly review of how the rollout is going",
        "Site visit to see the current setup",
    ],
    "note": [
        "Budget signed off for Q1, wants to start in January",
        "Prefers email to calls",
        "Decision expected after their board meeting",
        "Current supplier contract ends in March",
        "Wants references from two customers in the same industry",
    ],
}

FOLLOW_UP_TEXT: dict[str, list[str]] = {
    "call": ["Check in after the demo", "Confirm the seat count", "Call about the start date"],
    "email": ["Send the revised quote", "Chase the signed order form", "Send the onboarding plan"],
    "meeting": [
        "Book the onboarding kickoff",
        "Pricing review with their finance team",
        "Plan the rollout with IT",
    ],
    "note": ["Draft the renewal terms", "Prepare the price comparison", "Ask for a reference call"],
}

KINDS = ("note", "call", "email", "meeting")


def _slug(name: str) -> str:
    return "".join(ch for ch in name.lower() if ch.isalnum())


def _email(person: str, org_name: str | None) -> str:
    first, last = person.lower().split(" ", 1)
    domain = f"{_slug(org_name)}.example" if org_name else f"{_slug(person)}.example"
    return f"{first}.{last.replace(' ', '')}@{domain}"


def _phone(rng: random.Random) -> str:
    return f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}"


class _Times:
    """Past moments at business hours, relative to now."""

    def __init__(self, rng: random.Random):
        self.rng = rng
        self.now = clock.now()

    def days_ago(self, days: float) -> datetime:
        if days <= 0:
            return self.now - timedelta(minutes=self.rng.randint(20, 90))
        day = (self.now - timedelta(days=days)).date()
        moment = datetime(
            day.year,
            day.month,
            day.day,
            self.rng.randint(9, 16),
            self.rng.choice([0, 10, 15, 30, 40, 45]),
        )
        moment = clock.local(moment)
        return min(moment, self.now - timedelta(minutes=10))

    def hours_ago(self, hours: float) -> datetime:
        return self.now - timedelta(hours=hours)


def clear(conn: Connection) -> None:
    """Empty the CRM's tables."""
    for table in (activities, deals, contacts, organizations):
        conn.execute(delete(table))


def load(conn: Connection, size: str = "small") -> None:
    if size == "large":
        load_large(conn)
    else:
        load_small(conn)


def load_small(conn: Connection) -> None:
    rng = random.Random(SEED)
    times = _Times(rng)
    today = clock.today()
    stamp = clock.utc_now()

    org_ids: list[int] = []
    for name, industry, notes in ORGANIZATIONS:
        org_ids.append(
            conn.execute(
                insert(organizations)
                .values(
                    name=name,
                    website=f"{_slug(name)}.example",
                    industry=industry,
                    notes=notes,
                    created_at=stamp,
                    updated_at=stamp,
                )
                .returning(organizations.c.id)
            ).scalar_one()
        )

    # Contacts who will win a deal start as leads or qualified, so the win changes their status.
    won_contacts = {plan[2] for plan in DEALS if plan[3] == "won" and plan[2]}
    others = [c[0] for c in CONTACTS if c[0] not in won_contacts]
    statuses = (
        ["lead"] * STATUS_TARGETS["lead"]
        + ["qualified"] * STATUS_TARGETS["qualified"]
        + ["customer"] * (STATUS_TARGETS["customer"] - len(won_contacts))
    )
    assert len(statuses) == len(others)
    rng.shuffle(statuses)
    start_status = dict(zip(others, statuses))
    for i, name in enumerate(sorted(won_contacts)):
        start_status[name] = "lead" if i % 2 == 0 else "qualified"

    contact_ids: dict[str, int] = {}
    contact_first: dict[int, str] = {}
    for name, title, org_index in CONTACTS:
        org_name = ORGANIZATIONS[org_index][0] if org_index is not None else None
        contact_id = conn.execute(
            insert(contacts)
            .values(
                name=name,
                email=_email(name, org_name),
                phone=_phone(rng),
                job_title=title,
                notes=None,
                organization_id=org_ids[org_index] if org_index is not None else None,
                status=start_status[name],
                created_at=clock.to_utc(times.days_ago(rng.randint(200, 400))),
                updated_at=stamp,
            )
            .returning(contacts.c.id)
        ).scalar_one()
        contact_ids[name] = contact_id
        contact_first[contact_id] = name.split(" ")[0]

    # Deals: each starts at New and moves stage by stage to where it ends up.
    deal_info: list[dict[str, Any]] = []
    for name, org_index, contact_name, final, dollars, closed_days_ago, reason in DEALS:
        if final in rules.OPEN_STAGES:
            created_days = rng.randint(10, 120)
            steps = list(rules.OPEN_STAGES[1 : rules.OPEN_STAGES.index(final) + 1])
            end_days = rng.randint(1, max(2, created_days // 4))
            if name in LATE_DEALS:
                close_date = today - timedelta(days=rng.randint(3, 20))
            else:
                close_date = today + timedelta(days=rng.randint(7, 120))
        else:
            assert closed_days_ago is not None
            created_days = closed_days_ago + rng.randint(25, 90)
            reached = (
                rules.OPEN_STAGES.index(rng.choice(rules.OPEN_STAGES)) if final == "lost" else 3
            )
            steps = list(rules.OPEN_STAGES[1 : reached + 1]) + [final]
            end_days = closed_days_ago
            close_date = today + timedelta(days=30)
        created_at = times.days_ago(created_days)
        deal_id = rules.create_deal(
            conn,
            {
                "name": name,
                "organization_id": org_ids[org_index],
                "contact_id": contact_ids[contact_name] if contact_name else None,
                "stage": "new",
                "value_cents": dollars * 100,
                "close_date": close_date,
                "notes": None,
            },
            at=created_at,
        )
        # Spread the moves between the day it was created and the day it reached its stage.
        span = created_days - end_days
        for i, stage in enumerate(steps, start=1):
            days = created_days - span * i / len(steps)
            rules.move_deal(
                conn,
                deal_id,
                stage,
                lost_reason=reason if stage == "lost" else None,
                at=times.days_ago(days),
            )
        deal_info.append(
            {
                "id": deal_id,
                "name": name,
                "contact_id": contact_ids[contact_name] if contact_name else None,
                "open": final in rules.OPEN_STAGES,
                "created_days": created_days,
                "end_days": end_days,
            }
        )

    _log_small_activities(conn, rng, times, today, contact_ids, contact_first, deal_info)


def _log(
    conn: Connection,
    *,
    kind: str,
    description: str,
    at: datetime,
    contact_id=None,
    deal_id=None,
    follow_up_date: date | None = None,
    done: bool = False,
) -> None:
    stamp = clock.to_utc(at)
    conn.execute(
        insert(activities).values(
            kind=kind,
            contact_id=contact_id,
            deal_id=deal_id,
            description=description,
            occurred_at=stamp,
            follow_up_date=follow_up_date,
            follow_up_done=done,
            created_at=stamp,
            updated_at=stamp,
        )
    )


def _log_small_activities(
    conn, rng, times: _Times, today: date, contact_ids, contact_first, deal_info
) -> None:
    """100 logged activities: one on every contact, one on every deal, and 20 recent ones with follow-ups."""

    def text(kind: str, first: str | None) -> str:
        return rng.choice(LOGGED_TEXT[kind]).format(first=first or "the team")

    # One on every contact, over the last four months.
    for i, (name, contact_id) in enumerate(contact_ids.items()):
        kind = KINDS[i % 4]
        _log(
            conn,
            kind=kind,
            description=text(kind, contact_first[contact_id]),
            at=times.days_ago(rng.randint(2, 120)),
            contact_id=contact_id,
        )

    # One on every deal, while it was being worked on. The first three have follow-ups now done.
    for i, deal in enumerate(deal_info):
        kind = KINDS[(i + 1) % 4]
        days = rng.randint(deal["end_days"], max(deal["end_days"], deal["created_days"] - 1))
        at = times.days_ago(max(days, 1))
        first = contact_first.get(deal["contact_id"]) if deal["contact_id"] else None
        follow_up = at.date() + timedelta(days=3) if i < 3 else None
        _log(
            conn,
            kind=kind,
            description=text(kind, first),
            at=at,
            deal_id=deal["id"],
            follow_up_date=follow_up,
            done=follow_up is not None,
        )

    # Twenty recent ones, most with follow-ups: 6 due in the next 7 days, 4 overdue, 5 later, 5 done.
    open_deals = [d for d in deal_info if d["open"]]
    targets: list[tuple[str, int]] = [("deal", d["id"]) for d in open_deals] + [
        ("contact", c) for c in contact_ids.values()
    ]
    rng.shuffle(targets)
    plan = (
        [("upcoming", d) for d in (0, 1, 3, 5, 6, 7)]
        + [("overdue", d) for d in (-1, -2, -5, -7)]
        + [("later", d) for d in (9, 12, 15, 21, 30)]
        + [("done", d) for d in (-3, -6, -8, -10, -12)]
    )
    hours = [
        2,
        3,
        5,
        20,
        26,
        30,
        50,
        75,
        100,
        120,
        150,
        170,
        200,
        230,
        260,
        290,
        320,
        350,
        400,
        450,
    ]
    for (state, offset), (target, record_id), hours_ago in zip(plan, targets, hours):
        kind = rng.choice(KINDS)
        follow_up = today + timedelta(days=offset)
        at = times.hours_ago(hours_ago)
        if state in ("overdue", "done"):
            at = min(at, times.days_ago(-offset + 2))
        _log(
            conn,
            kind=kind,
            description=rng.choice(FOLLOW_UP_TEXT[kind]),
            at=at,
            contact_id=record_id if target == "contact" else None,
            deal_id=record_id if target == "deal" else None,
            follow_up_date=follow_up,
            done=state == "done",
        )


# The large data set ------------------------------------------------------------------------

LARGE_COUNT = 3_000
_WORDS = [
    "Harbour",
    "Kestrel",
    "Brightwater",
    "Northgate",
    "Stonebridge",
    "Calder",
    "Alder",
    "Granite",
    "Meridian",
    "Westmark",
    "Juniper",
    "Copperline",
    "Orchard",
    "Fernhill",
    "Linden",
    "Ashford",
    "Pinecrest",
    "Blue Ridge",
    "Riverside",
    "Summit",
    "Oakmont",
    "Silverline",
    "Redwood",
    "Lakeside",
    "Highfield",
    "Eastwood",
    "Clearwater",
    "Ironbridge",
    "Maple",
    "Willow",
    "Cedar",
    "Beacon",
    "Falcon",
    "Heron",
    "Sterling",
    "Windmill",
    "Greystone",
    "Larkspur",
    "Thornbury",
    "Bramble",
    "Hollow",
    "Kingsway",
    "Marlow",
    "Newbury",
    "Pemberton",
    "Quarry",
    "Rosewood",
    "Sandhill",
    "Tidewater",
    "Vantage",
]
_NOUNS = [
    "Logistics",
    "Pharmacies",
    "Clinics",
    "Freight",
    "Builders",
    "Retail",
    "Health Group",
    "Credit Union",
    "Hospitality",
    "Academy",
    "Manufacturing",
    "Hotels",
    "Schools",
    "Outfitters",
    "Medical",
    "Foods",
    "Engineering",
    "Partners",
    "Supply",
    "Systems",
    "Dental",
    "Motors",
    "Labs",
    "Printing",
    "Energy",
    "Farms",
    "Insurance",
    "Studios",
    "Storage",
    "Transport",
    "Textiles",
    "Packaging",
    "Furniture",
    "Brewing",
    "Electrics",
    "Plastics",
    "Optics",
    "Marine",
    "Aviation",
    "Robotics",
    "Interiors",
    "Analytics",
    "Ceramics",
    "Metals",
    "Garden Centers",
    "Bakeries",
    "Veterinary",
    "Fitness",
    "Travel",
    "Media",
    "Homes",
    "Cleaning",
    "Security",
    "Couriers",
    "Wholesale",
    "Tooling",
    "Glass",
    "Paper",
    "Timber",
    "Water",
]
_FIRST = [c[0].split(" ")[0] for c in CONTACTS] + [
    "Ava",
    "Noah",
    "Mia",
    "Leo",
    "Ivy",
    "Max",
    "Ella",
    "Kai",
    "Ruby",
    "Finn",
    "Lena",
    "Omar",
    "Tara",
    "Raj",
    "Ines",
    "Hugo",
    "Maya",
    "Theo",
    "Nia",
    "Eli",
]
_LAST = [c[0].split(" ", 1)[1] for c in CONTACTS] + [
    "Shah",
    "Moreno",
    "Fischer",
    "Kowalski",
    "Murphy",
    "Silva",
    "Ahmed",
    "Larsen",
    "Costa",
    "Byrne",
    "Patel",
    "Jensen",
    "Romero",
    "Ito",
    "Clarke",
]
_INDUSTRIES = sorted({o[1] for o in ORGANIZATIONS})
_DEAL_THINGS = [
    "licences",
    "onboarding",
    "support renewal",
    "rollout",
    "training",
    "integration",
    "pilot",
    "expansion",
]


def load_large(conn: Connection) -> None:
    """3,000 organizations, contacts, deals and logged activities, for the speed tests."""
    rng = random.Random(SEED + 1)
    today = clock.today()
    now_utc = clock.utc_now()

    org_names = [f"{w} {n}" for w in _WORDS for n in _NOUNS][:LARGE_COUNT]
    conn.execute(
        insert(organizations),
        [
            {
                "name": name,
                "website": f"{_slug(name)}.example",
                "industry": rng.choice(_INDUSTRIES),
                "notes": None,
                "created_at": now_utc,
                "updated_at": now_utc,
            }
            for name in org_names
        ],
    )
    org_ids = list(conn.execute(select(organizations.c.id).order_by(organizations.c.id)).scalars())
    org_name_by_id = dict(zip(org_ids, org_names))

    people = []
    for i in range(LARGE_COUNT):
        name = f"{_FIRST[i % len(_FIRST)]} {_LAST[(i // len(_FIRST)) % len(_LAST)]}"
        org_index = rng.randrange(len(org_ids)) if rng.random() > 0.08 else None
        people.append(
            {
                "name": name,
                "email": _email(name, org_names[org_index] if org_index is not None else None),
                "phone": _phone(rng),
                "job_title": rng.choice(CONTACTS)[1],
                "notes": None,
                "organization_id": org_ids[org_index] if org_index is not None else None,
                "status": rng.choice(rules.STATUSES),
                "created_at": now_utc,
                "updated_at": now_utc,
            }
        )
    conn.execute(insert(contacts), people)
    contact_rows = conn.execute(
        select(contacts.c.id, contacts.c.organization_id).order_by(contacts.c.id)
    ).all()

    # 300 open deals, 1,700 won and 1,000 lost over three years.
    stages = [s for s in rules.OPEN_STAGES for _ in range(75)] + ["won"] * 1_700 + ["lost"] * 1_000
    rows: list[dict[str, Any]] = []
    for i, stage in enumerate(stages):
        contact = rng.choice(contact_rows) if rng.random() > 0.05 else None
        org_id = (
            contact.organization_id
            if contact is not None and contact.organization_id
            else rng.choice(org_ids)
        )
        if stage in rules.OPEN_STAGES:
            close_date = today + timedelta(days=rng.randint(-30, 120))
            furthest = stage
        else:
            close_date = today - timedelta(days=rng.randint(0, 1_095))
            furthest = "won" if stage == "won" else rng.choice(rules.OPEN_STAGES)
        created = clock.local(
            datetime.combine(close_date - timedelta(days=rng.randint(10, 120)), datetime.min.time())
        )
        rows.append(
            {
                "name": f"{org_name_by_id[org_id]} {rng.choice(_DEAL_THINGS)} {i}",
                "organization_id": org_id,
                "contact_id": contact.id if contact is not None else None,
                "stage": stage,
                "value_cents": rng.randint(50, 1_500) * 10_000,
                "probability": rules.USUAL_PROBABILITY[stage],
                "close_date": close_date,
                "lost_reason": rng.choice(
                    [None, "Chose a cheaper supplier", "Budget moved to next year"]
                )
                if stage == "lost"
                else None,
                "notes": None,
                "position": 0,
                "furthest_stage": furthest,
                "created_at": clock.to_utc(min(created, clock.now())),
                "updated_at": now_utc,
            }
        )
    # Positions: each column numbered from 0, newest close date at the top.
    for stage in rules.STAGES:
        in_stage = sorted(
            (r for r in rows if r["stage"] == stage), key=lambda r: r["close_date"], reverse=True
        )
        for position, row in enumerate(in_stage):
            row["position"] = position
    conn.execute(insert(deals), rows)

    # Won deals make their contacts customers.
    won_contacts = {r["contact_id"] for r in rows if r["stage"] == "won" and r["contact_id"]}
    conn.execute(update(contacts).where(contacts.c.id.in_(won_contacts)).values(status="customer"))

    deal_rows = conn.execute(
        select(deals.c.id, deals.c.stage, deals.c.furthest_stage, deals.c.close_date)
    ).all()
    entries = []
    for d in deal_rows:
        if d.stage in rules.CLOSED_STAGES:
            before = "negotiation" if d.stage == "won" else d.furthest_stage
            moment = clock.to_utc(
                datetime.combine(d.close_date, datetime.min.time()).replace(hour=12)
            )
            entries.append(
                {
                    "kind": "stage_change",
                    "deal_id": d.id,
                    "contact_id": None,
                    "description": f"Moved from {rules.STAGE_LABELS[before]} to {rules.STAGE_LABELS[d.stage]}",
                    "occurred_at": min(moment, now_utc),
                    "follow_up_date": None,
                    "follow_up_done": False,
                    "from_value": before,
                    "to_value": d.stage,
                    "created_at": now_utc,
                    "updated_at": now_utc,
                }
            )
    deal_ids = [d.id for d in deal_rows]
    contact_ids = [c.id for c in contact_rows]
    for i in range(LARGE_COUNT):
        kind = KINDS[i % 4]
        on_deal = rng.random() < 0.5
        occurred = clock.utc_now() - timedelta(days=rng.randint(0, 720), hours=rng.randint(0, 23))
        follow_up = None
        done = False
        if rng.random() < 0.2:
            follow_up = today + timedelta(days=rng.randint(-60, 30))
            done = follow_up < today - timedelta(days=3) and rng.random() < 0.97
        entries.append(
            {
                "kind": kind,
                "deal_id": rng.choice(deal_ids) if on_deal else None,
                "contact_id": None if on_deal else rng.choice(contact_ids),
                "description": rng.choice(LOGGED_TEXT[kind]).format(first="the team"),
                "occurred_at": occurred,
                "follow_up_date": follow_up,
                "follow_up_done": done,
                "from_value": None,
                "to_value": None,
                "created_at": now_utc,
                "updated_at": now_utc,
            }
        )
    conn.execute(insert(activities), entries)
