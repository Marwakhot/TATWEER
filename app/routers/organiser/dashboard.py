import uuid
from typing import Literal

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.routers.common import csv_response
from app.services import dashboard

router = APIRouter(prefix="/dashboard")


@router.get("/stalls")
def stalls(db: Session = Depends(get_db)):
    """Every active stall of the current edition with its stamps, busiest first. Stalls nobody has visited count as 0."""
    return dashboard.stalls(db, dashboard.resolve_scope(db))


@router.get("/stalls/{stall_id}")
def stall(stall_id: uuid.UUID, db: Session = Depends(get_db)):
    """One stall's statistics for the current edition."""
    return dashboard.stall(db, dashboard.resolve_scope(db), stall_id)


@router.get("/{section}")
def dashboard_section(
    section: Literal["overview", "festival", "returns", "orders", "youth", "heritage", "loop"],
    format: Literal["json", "csv"] = "json",
    db: Session = Depends(get_db),
):
    """The current festival edition. `?format=csv` downloads the same data."""
    scope = dashboard.resolve_scope(db)
    result = dashboard.SECTIONS[section](db, scope)
    if format == "csv":
        return csv_response(result, f"liwa-{section}")
    return result
