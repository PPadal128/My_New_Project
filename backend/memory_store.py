from collections import Counter
from datetime import datetime, timedelta, timezone
from statistics import mean

EVENTS = []
SESSIONS = {}
RETENTION_DAYS = 5


def _parse_time(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def _is_recent(value):
    parsed = _parse_time(value)
    if not parsed:
        return True
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed >= datetime.now(timezone.utc) - timedelta(days=RETENTION_DAYS)


def cleanup_old_records():
    global EVENTS
    EVENTS = [event for event in EVENTS if _is_recent(event.get("timestamp"))]
    old_session_ids = [
        session_id
        for session_id, session in SESSIONS.items()
        if not _is_recent(session.get("start_time") or session.get("created_at") or session.get("updated_at"))
    ]
    for session_id in old_session_ids:
        SESSIONS.pop(session_id, None)


def add_event(event):
    cleanup_old_records()
    EVENTS.append(event)
    return {"ok": True, "id": f"memory-{len(EVENTS)}", "storage": "memory"}


def start_session(session):
    cleanup_old_records()
    document = dict(session)
    document["created_at"] = datetime.now(timezone.utc).isoformat()
    SESSIONS.setdefault(document["session_id"], document)
    return {"ok": True, "session_id": document["session_id"], "storage": "memory"}


def end_session(session):
    cleanup_old_records()
    document = dict(session)
    document["updated_at"] = datetime.now(timezone.utc).isoformat()
    SESSIONS[document["session_id"]] = {**SESSIONS.get(document["session_id"], {}), **document}
    return {"ok": True, "session_id": document["session_id"], "storage": "memory"}


def get_sessions(player_id):
    cleanup_old_records()
    rows = [session for session in SESSIONS.values() if session.get("player_id") == player_id]
    rows.sort(key=lambda session: session.get("start_time") or "", reverse=True)
    return {"sessions": rows}


def _payload(event):
    return event.get("payload", {}) or {}


def _events_for_user(user_id=None):
    cleanup_old_records()
    if not user_id:
        return list(EVENTS)
    return [event for event in EVENTS if _payload(event).get("user_id") == user_id or _payload(event).get("player_id") == user_id]


def event_counts(user_id=None):
    counts = Counter(event.get("event_name") for event in _events_for_user(user_id))
    return [
        {"event_name": name, "label": name.replace("_", " ").title(), "count": count}
        for name, count in counts.most_common()
    ]


def summary(user_id=None):
    events = _events_for_user(user_id)
    sessions = get_sessions(user_id).get("sessions", []) if user_id else list(SESSIONS.values())
    finished = [session for session in sessions if session.get("status") and session.get("status") != "running"]
    scores = [session.get("final_score", 0) for session in finished]
    durations = [session.get("duration", 0) for session in finished]
    return {
        "total_games": len([event for event in events if event.get("event_name") == "game_started"]) or len(sessions),
        "total_coins": sum(session.get("coins", 0) for session in sessions),
        "total_revives": 0,
        "game_over_count": len(finished),
        "avg_score": round(mean(scores), 2) if scores else 0,
        "best_score": max(scores, default=0),
        "best_distance": max((session.get("distance", 0) for session in sessions), default=0),
        "total_distance": sum(session.get("distance", 0) for session in sessions),
        "total_rewards": sum(sum((session.get("rewards") or {}).values()) for session in sessions),
        "best_survival_time": max(durations, default=0),
        "total_jumps": sum(session.get("jumps", 0) for session in sessions),
        "total_slides": sum(session.get("slides", 0) for session in sessions),
        "lane_changes": sum(session.get("lane_changes", 0) for session in sessions),
        "total_crashes": len([session for session in finished if session.get("status") == "crashed"]),
        "revive_rate": 0,
        "favorite_lane": "Not enough data",
        "rank": None,
    }


def users():
    grouped = {}
    for event in EVENTS:
        payload = _payload(event)
        user_id = payload.get("user_id") or payload.get("player_id")
        if not user_id:
            continue
        grouped.setdefault(user_id, {
            "user_id": user_id,
            "user_name": payload.get("user_name") or payload.get("player_name") or "Unknown Player",
            "event_count": 0,
            "best_score": 0,
            "total_coins": 0,
            "last_seen": None,
        })
        grouped[user_id]["event_count"] += 1
        grouped[user_id]["best_score"] = max(grouped[user_id]["best_score"], payload.get("score", 0))
        grouped[user_id]["total_coins"] = max(grouped[user_id]["total_coins"], payload.get("coins", 0))
        grouped[user_id]["last_seen"] = event.get("timestamp")
    rows = sorted(grouped.values(), key=lambda row: (-row["best_score"], -row["event_count"]))
    for index, row in enumerate(rows, start=1):
        row["rank"] = index
    return rows


def player_dashboard(user_id):
    sessions = get_sessions(user_id)["sessions"]
    scores = [session.get("final_score", 0) for session in sessions]
    distances = [session.get("distance", 0) for session in sessions]
    survival = [session.get("duration", 0) for session in sessions]
    coins = [session.get("coins", 0) for session in sessions]
    data = summary(user_id)
    return {
        "player": next((user for user in users() if user["user_id"] == user_id), None),
        "summary": data,
        "event_counts": event_counts(user_id),
        "action_summary": {"movement": [], "survival": [], "rewards": []},
        "insights": ["Using temporary in-memory analytics until MongoDB is connected."],
        "analytics_lab": {
            "playstyle": {"label": "Local Runner", "description": "Session data is active in memory."},
            "descriptive": {"avg_survival_time": round(mean(survival), 2) if survival else 0},
            "predictive": {"crash_risk_label": "Unknown", "crash_risk_score": 0, "next_score_range": "-"},
            "scores": {"stability_score": 0, "improvement_score": 0, "risk_index": 0, "reward_efficiency": 0},
            "trends": {"score": scores, "score_moving_average": scores, "survival": survival, "coins": coins, "distance": distances},
            "distributions": {"lanes": [], "crashes": [], "rewards": [], "outcomes": [], "survival_histogram": []},
            "action_mix": event_counts(user_id),
            "correlation": {"labels": [], "matrix": []},
            "comparison": {},
            "recommendation": "Connect MongoDB when you want persistent analytics across restarts.",
        },
        "recent_runs": sessions[:5],
        "leaderboard": users()[:5],
    }
