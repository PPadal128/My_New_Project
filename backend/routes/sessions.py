from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from database import DatabaseUnavailable, get_db, ping_db
from memory_store import end_session as memory_end_session
from memory_store import get_sessions as memory_get_sessions
from memory_store import start_session as memory_start_session

router = APIRouter(prefix="/sessions", tags=["sessions"])
RETENTION_DAYS = 5


class SessionStart(BaseModel):
    session_id: str
    player_id: str
    player_name: str = "Player"
    start_time: str
    status: str = "running"


class SessionEnd(BaseModel):
    session_id: str
    player_id: str
    end_time: str
    duration: float = 0
    final_score: int = 0
    distance: int = 0
    coins: int = 0
    rewards: dict[str, int] = Field(default_factory=dict)
    jumps: int = 0
    slides: int = 0
    lane_changes: int = 0
    crash_reason: str = "none"
    status: str = "completed"


def dump(model):
    return model.model_dump() if hasattr(model, "model_dump") else model.dict()


def cleanup_old_records():
    cutoff = (datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)).isoformat()
    db = get_db()
    db.sessions.delete_many({
        "$or": [
            {"start_time": {"$lt": cutoff}},
            {"created_at": {"$lt": cutoff}},
        ]
    })
    db.events.delete_many({"timestamp": {"$lt": cutoff}})


@router.post("/start")
def start_session(session: SessionStart):
    document = dump(session)
    try:
        ping_db()
        cleanup_old_records()
        document["created_at"] = datetime.now(timezone.utc).isoformat()
        get_db().sessions.update_one(
            {"session_id": session.session_id},
            {"$setOnInsert": document},
            upsert=True,
        )
        return {"ok": True, "session_id": session.session_id}
    except DatabaseUnavailable as exc:
        return memory_start_session(document)


@router.post("/end")
def end_session(session: SessionEnd):
    document = dump(session)
    try:
        ping_db()
        cleanup_old_records()
        document["updated_at"] = datetime.now(timezone.utc).isoformat()
        get_db().sessions.update_one(
            {"session_id": session.session_id},
            {"$set": document},
            upsert=True,
        )
        return {"ok": True, "session_id": session.session_id}
    except DatabaseUnavailable as exc:
        return memory_end_session(document)


@router.get("/{player_id}")
def get_sessions(player_id: str):
    try:
        ping_db()
        cleanup_old_records()
        sessions = list(
            get_db().sessions.find({"player_id": player_id}, {"_id": 0}).sort("start_time", -1)
        )
        return {"sessions": sessions}
    except DatabaseUnavailable as exc:
        return memory_get_sessions(player_id)
