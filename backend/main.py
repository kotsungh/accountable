"""The FastAPI app.

On start it brings the database up to date with the migrations, then loads the sample data if
the database is new. Every route under /api needs a sign-in token, except the four that can't:
the health check, the sign-in settings, the test sign-in's own routes and the page itself. The
testing routes exist only in test mode (ACCOUNTABLE_TEST_MODE=1), and the test sign-in only with
ACCOUNTABLE_TEST_SIGN_IN=1. Once `npm run build` has run, it serves the built frontend too.
"""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse

from backend import auth, clock, db, errors, settings, test_sign_in
from backend.copilot import router as copilot
from backend.crm import router as crm

API_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]
NOT_FOUND = "Not found"


def sign_in_config() -> dict[str, str]:
    """Where the browser signs in, and the one key it may hold."""
    if settings.test_sign_in():
        return {"url": "/api/test-sign-in", "publishable_key": test_sign_in.PUBLISHABLE_KEY}
    return {"url": settings.supabase_url(), "publishable_key": settings.supabase_publishable_key()}


def _include_api(app: FastAPI) -> None:
    # Each area's routes, all signed in. A new area adds its router here.
    app.include_router(crm.router, prefix="/api", dependencies=auth.SIGNED_IN)
    app.include_router(auth.router, prefix="/api", dependencies=auth.SIGNED_IN)
    # The Copilot checks the token but opens no database connection.
    app.include_router(copilot.router, prefix="/api", dependencies=[Depends(auth.token_claims)])

    if settings.test_mode():
        from backend import testing

        app.include_router(testing.router, prefix="/api", dependencies=auth.SIGNED_IN)
    if settings.test_sign_in():
        app.include_router(test_sign_in.router, prefix="/api")

    # Last, so it catches only what nothing above did: signed out, a 401; signed in, a 404.
    @app.api_route(
        "/api/{rest:path}",
        methods=API_METHODS,
        dependencies=auth.SIGNED_IN,
        include_in_schema=False,
    )
    def unknown_api_address(rest: str):
        raise HTTPException(404, NOT_FOUND)


def _serve_frontend(app: FastAPI) -> None:
    """Any address outside /api gets the built page, or the built file it names."""

    @app.get("/{rest:path}", include_in_schema=False)
    def frontend(rest: str):
        dist = settings.frontend_dist().resolve()
        index = dist / "index.html"
        if not index.is_file():
            raise HTTPException(404, "The frontend isn't built. Run npm run build.")
        wanted = (dist / rest).resolve()
        if rest and wanted.is_file() and wanted.is_relative_to(dist):
            return FileResponse(wanted)
        # The page itself is asked for again each time, so a new version shows at once.
        return FileResponse(index, headers={"Cache-Control": "no-cache"})


def create_app() -> FastAPI:
    if settings.test_sign_in():
        test_sign_in.check_database(settings.database_url())

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        was_new = db.upgrade()
        if was_new:
            from backend import seed

            with db.get_engine().begin() as conn:
                seed.load_sample_data(conn)
        yield

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.add_middleware(clock.TimeZoneMiddleware)
    errors.install(app, crm.field_messages)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.get("/api/sign-in-config")
    def get_sign_in_config() -> dict[str, str]:
        return sign_in_config()

    _include_api(app)
    _serve_frontend(app)
    return app


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="127.0.0.1", port=settings.api_port())
