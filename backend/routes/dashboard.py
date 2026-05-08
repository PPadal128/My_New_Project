from fastapi import APIRouter, HTTPException, Query

from database import DatabaseUnavailable
from memory_store import event_counts as memory_event_counts
from memory_store import player_dashboard as memory_player_dashboard
from memory_store import summary as memory_summary
from memory_store import users as memory_users
from services.analytics import get_event_counts, get_player_dashboard, get_summary, get_users

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def summary(user_id: str | None = Query(default=None)):
    try:
        return get_summary(user_id=user_id)
    except DatabaseUnavailable as exc:
        return memory_summary(user_id=user_id)


@router.get("/events")
def events(user_id: str | None = Query(default=None)):
    try:
        return {"events": get_event_counts(user_id=user_id)}
    except DatabaseUnavailable as exc:
        return {"events": memory_event_counts(user_id=user_id)}


@router.get("/users")
def users():
    try:
        return {"users": get_users()}
    except DatabaseUnavailable as exc:
        return {"users": memory_users()}


@router.get("/player/{user_id}")
def player_dashboard(user_id: str):
    try:
        return get_player_dashboard(user_id)
    except DatabaseUnavailable as exc:
        return memory_player_dashboard(user_id)
