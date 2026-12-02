
import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import settings
from app.database.connection import engine

logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.APP_NAME,
    description="Condux API",
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in settings.CORS_ORIGINS.split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "Condux FastAPI is running"}


@app.get("/api/v1/health")
def health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("PostgreSQL health check failed")
        return {
            "backend": "connected",
            "database": "disconnected",
            "status": "unhealthy",
        }

    return {
        "backend": "connected",
        "database": "connected",
        "status": "healthy",
    }


@app.get("/api/v1/db-test")
def db_test():
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT 1")).scalar_one()
    except SQLAlchemyError as exc:
        logger.exception("PostgreSQL database test failed")
        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        ) from exc

    return {"result": result}
