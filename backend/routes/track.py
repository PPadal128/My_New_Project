from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException

from database import DatabaseUnavailable, get_db, ping_db
from memory_store import add_event
from models import TrackEvent

router = APIRouter(tags=["tracking"])
RETENTION_DAYS = 5


def as_dict(model):
    if hasattr(model, "model_dump"):
        return model.model_dump()
    return model.dict()


def cleanup_old_records():
    cutoff = (datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)).isoformat()
    db = get_db()
    db.events.delete_many({"timestamp": {"$lt": cutoff}})
    db.sessions.delete_many({
        "$or": [
            {"start_time": {"$lt": cutoff}},
            {"created_at": {"$lt": cutoff}},
        ]
    })


@router.get("/health/mongo")
def mongo_health():
    try:
        ping_db()
    except DatabaseUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return {"ok": True, "message": "MongoDB connected"}


@router.post("/track")
def track_event(event: TrackEvent):
    document = as_dict(event)
    try:
        ping_db()
        cleanup_old_records()
        result = get_db().events.insert_one(document)
    except DatabaseUnavailable as exc:
        return add_event(document)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not save event: {exc}") from exc

    return {"ok": True, "id": str(result.inserted_id)}
