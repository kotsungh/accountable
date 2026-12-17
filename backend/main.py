"""The FastAPI app.

On start it brings the database up to date with the migrations, then loads the sample data if
the database is new. The testing routes exist only in test mode (ACCOUNTABLE_TEST_MODE=1).
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend import db, errors, settings
from backend.crm import router as crm


def create_app() -> FastAPI:
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        was_new = db.upgrade()
        if was_new:
            from backend import seed

            with db.get_engine().begin() as conn:
                seed.load_sample_data(conn)
        yield

    app = FastAPI(title="Accountable", lifespan=lifespan)
    errors.install(app, crm.field_messages)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    # Each area's routes. A new area adds its router here.
    app.include_router(crm.router, prefix="/api")

    if settings.test_mode():
        from backend import testing

        app.include_router(testing.router, prefix="/api")

    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="127.0.0.1", port=settings.api_port())
