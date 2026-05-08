from collections import Counter
from statistics import mean, median, pstdev, variance

from database import get_db, ping_db

EVENT_LABELS = {
    "game_loaded": "Game Loaded",
    "user_identified": "Player Identified",
    "game_started": "Runs Started",
    "lane_changed": "Lane Changes",
    "player_jumped": "Jumps",
    "player_slid": "Slides",
    "coin_collected": "Coins Collected",
    "obstacle_hit": "Crashes",
    "game_over": "Runs Ended",
    "revive_clicked": "Revive Clicks",
    "revive_used": "Revives Used",
    "restart_clicked": "Restarts",
}


def _user_filter(user_id=None):
    return {"payload.user_id": user_id} if user_id else {}


def _events_for_user(user_id):
    return list(
        get_db().events.find(_user_filter(user_id), {"_id": 0}).sort("timestamp", 1)
    )


def _payload(event):
    return event.get("payload", {}) or {}


def _event_label(event_name):
    return EVENT_LABELS.get(event_name, event_name.replace("_", " ").title())



def _clamp(value, low=0, high=100):
    return max(low, min(high, round(value, 1)))


def _moving_average(values, window=3):
    if not values:
        return []
    result = []
    for index in range(len(values)):
        start = max(0, index - window + 1)
        result.append(round(sum(values[start:index + 1]) / (index - start + 1), 2))
    return result


def _runs_from_events(events):
    runs = []
    for event in events:
        if event.get("event_name") not in ("game_over", "game_cancelled"):
            continue
        payload = _payload(event)
        runs.append({
            "session_id": payload.get("session_id"),
            "score": payload.get("score", 0),
            "coins": payload.get("coins", payload.get("total_coins", 0)),
            "duration": round(payload.get("run_time", 0), 1),
            "distance": payload.get("distance", payload.get("score", 0)),
            "speed": payload.get("game_speed", 0),
            "lane": payload.get("lane"),
            "end_reason": payload.get("reason", "game_over"),
            "game_status": payload.get("game_status", "crashed"),
            "start_time": payload.get("start_time"),
            "end_time": payload.get("end_time"),
            "rewards": payload.get("rewards_collected", 0),
            "timestamp": event.get("timestamp"),
        })
    return runs


def _playstyle(summary, events):
    counts = Counter(event.get("event_name") for event in events)
    games = max(summary.get("total_games", 0), 1)
    lane_changes = counts.get("lane_changed", 0)
    jumps = counts.get("player_jumped", 0)
    slides = counts.get("player_slid", 0)
    coins = summary.get("total_coins", 0)
    best_survival = summary.get("best_survival_time", 0)

    if coins / games >= 10:
        return {"label": "Coin Hunter", "description": "Prioritizes reward collection and coin routes."}
    if lane_changes / games >= 10:
        return {"label": "Risk Taker", "description": "Uses frequent lane switches and aggressive positioning."}
    if best_survival >= 45 and lane_changes / games < 6:
        return {"label": "Defensive Survivor", "description": "Survives with controlled, low-risk movement."}
    if jumps > slides * 2 and jumps > lane_changes * 0.35:
        return {"label": "Jump Specialist", "description": "Relies heavily on jump timing to survive."}
    return {"label": "Balanced Runner", "description": "Uses a mixed strategy across movement, survival, and rewards."}



def _bucket_histogram(values, bucket_size=10):
    if not values:
        return []
    buckets = Counter(int(value // bucket_size) * bucket_size for value in values)
    return [
        {"label": f"{start}-{start + bucket_size}", "count": buckets[start]}
        for start in sorted(buckets)
    ]


def _pearson(xs, ys):
    if len(xs) < 2 or len(ys) < 2 or len(xs) != len(ys):
        return 0
    x_mean = mean(xs)
    y_mean = mean(ys)
    numerator = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    x_den = sum((x - x_mean) ** 2 for x in xs) ** 0.5
    y_den = sum((y - y_mean) ** 2 for y in ys) ** 0.5
    if not x_den or not y_den:
        return 0
    return round(numerator / (x_den * y_den), 2)


def _correlation_matrix(runs):
    features = {
        "Score": [run.get("score", 0) for run in runs],
        "Coins": [run.get("coins", 0) for run in runs],
        "Distance": [run.get("distance", 0) for run in runs],
        "Rewards": [run.get("rewards", 0) for run in runs],
        "Duration": [run.get("duration", 0) for run in runs],
    }
    labels = list(features.keys())
    return {
        "labels": labels,
        "matrix": [
            [_pearson(features[row], features[col]) for col in labels]
            for row in labels
        ],
    }


def _prediction_block(scores, survival, summary):
    if not scores:
        return {
            "next_score_range": "Play first run",
            "expected_survival": "-",
            "crash_risk_label": "Unknown",
            "crash_risk_score": 0,
            "trend_label": "No data yet",
            "improvement_percent": 0,
        }

    recent = scores[-5:]
    recent_avg = mean(recent)
    score_std = pstdev(scores) if len(scores) > 1 else max(recent_avg * 0.18, 10)
    low = max(0, round(recent_avg - score_std * 0.6))
    high = round(recent_avg + score_std * 0.8)
    expected_survival = round(mean(survival[-5:]), 1) if survival else 0
    games = max(summary.get("total_games", 0), 1)
    crash_rate = summary.get("total_crashes", 0) / games
    lane_pressure = min(summary.get("lane_changes", 0) / games / 12, 1)
    crash_risk = _clamp(crash_rate * 55 + lane_pressure * 35 + (1 if expected_survival < 15 else 0) * 10)
    if crash_risk >= 70:
        risk_label = "High"
    elif crash_risk >= 40:
        risk_label = "Medium"
    else:
        risk_label = "Low"

    first_avg = mean(scores[:5]) if scores[:5] else 0
    improvement_percent = round(((recent_avg - first_avg) / first_avg) * 100, 1) if first_avg else 0
    if improvement_percent > 8:
        trend = "Improving"
    elif improvement_percent < -8:
        trend = "Declining"
    else:
        trend = "Stable"

    return {
        "next_score_range": f"{low}-{high}",
        "expected_survival": f"{expected_survival}s",
        "crash_risk_label": risk_label,
        "crash_risk_score": crash_risk,
        "trend_label": trend,
        "improvement_percent": improvement_percent,
    }

def _analytics_lab(summary, events):
    runs = _runs_from_events(events)
    scores = [run["score"] for run in runs]
    survival = [run["duration"] for run in runs]
    coins = [run["coins"] for run in runs]
    distances = [run["distance"] for run in runs]
    outcomes = Counter(run.get("game_status", "crashed") for run in runs)
    lane_counter = Counter(str(_payload(event).get("lane")) for event in events if _payload(event).get("lane") is not None)
    crash_counter = Counter(_payload(event).get("reason", "obstacle_hit") for event in events if event.get("event_name") in ("game_over", "game_cancelled"))
    reward_counter = Counter(_payload(event).get("reward_label", _payload(event).get("reward_name", "Reward")) for event in events if event.get("event_name") == "reward_collected")
    action_mix = [
        {"label": "Lane", "count": sum(1 for event in events if event.get("event_name") == "lane_changed")},
        {"label": "Jump", "count": sum(1 for event in events if event.get("event_name") == "player_jumped")},
        {"label": "Slide", "count": sum(1 for event in events if event.get("event_name") == "player_slid")},
        {"label": "Rewards", "count": sum(1 for event in events if event.get("event_name") == "reward_collected")},
    ]

    first_avg = mean(scores[:3]) if scores[:3] else 0
    recent_avg = mean(scores[-3:]) if scores[-3:] else 0
    improvement_delta = recent_avg - first_avg
    improvement_score = _clamp(50 + improvement_delta / 8) if len(scores) >= 2 else 0
    score_mean = mean(scores) if scores else 0
    score_std = pstdev(scores) if len(scores) > 1 else 0
    stability_score = _clamp(100 - ((score_std / score_mean) * 100 if score_mean else 0)) if scores else 0
    games = max(summary.get("total_games", 0), 1)
    risk_index = _clamp((summary.get("lane_changes", 0) / games) * 5 + (summary.get("total_crashes", 0) / games) * 18)
    best_survival = max(summary.get("best_survival_time", 0), 1)
    reward_efficiency = _clamp((summary.get("total_coins", 0) / games) * 8 + (summary.get("total_coins", 0) / best_survival) * 6)

    predictive = _prediction_block(scores, survival, summary)
    descriptive = {
        "median_score": round(median(scores), 2) if scores else 0,
        "score_variance": round(variance(scores), 2) if len(scores) > 1 else 0,
        "avg_distance": round(mean(distances), 2) if distances else 0,
        "avg_survival_time": round(mean(survival), 2) if survival else 0,
        "avg_coins_per_run": round(mean(coins), 2) if coins else 0,
    }

    return {
        "playstyle": _playstyle(summary, events),
        "descriptive": descriptive,
        "predictive": predictive,
        "scores": {
            "improvement_score": improvement_score,
            "stability_score": stability_score,
            "risk_index": risk_index,
            "reward_efficiency": reward_efficiency,
        },
        "trends": {
            "score": scores,
            "score_moving_average": _moving_average(scores),
            "survival": survival,
            "coins": coins,
            "distance": distances,
        },
        "distributions": {
            "lanes": [{"label": f"Lane {lane}", "count": count} for lane, count in sorted(lane_counter.items())],
            "crashes": [{"label": reason.replace("_", " ").title(), "count": count} for reason, count in crash_counter.items()],
            "rewards": [{"label": reward, "count": count} for reward, count in reward_counter.items()],
            "outcomes": [{"label": outcome.replace("_", " ").title(), "count": count} for outcome, count in outcomes.items()],
            "survival_histogram": _bucket_histogram(survival, 10),
        },
        "action_mix": action_mix,
        "correlation": _correlation_matrix(runs),
        "comparison": {
            "first_3_avg_score": round(first_avg, 2),
            "recent_3_avg_score": round(recent_avg, 2),
            "improvement_delta": round(improvement_delta, 2),
        },
        "recommendation": _recommendation(summary, events),
    }


def _recommendation(summary, events):
    counts = Counter(event.get("event_name") for event in events)
    games = max(summary.get("total_games", 0), 1)
    if summary.get("total_crashes", 0) / games >= 0.8 and summary.get("best_survival_time", 0) < 20:
        return "Enable beginner pacing: reduce obstacle density for this player until survival improves."
    if counts.get("lane_changed", 0) / games > 12:
        return "Coach fewer lane switches near obstacles; this player shows a high-risk movement pattern."
    if summary.get("total_coins", 0) / games < 4:
        return "Add safer coin trails in the center lane to improve reward engagement."
    return "Difficulty looks acceptable. Next improvement target: add richer obstacle-type tracking."

def get_event_counts(user_id=None):
    ping_db()
    pipeline = []
    match = _user_filter(user_id)
    if match:
        pipeline.append({"$match": match})
    pipeline.extend([
        {"$group": {"_id": "$event_name", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
    ])
    return [
        {
            "event_name": item["_id"],
            "label": _event_label(item["_id"]),
            "count": item["count"],
        }
        for item in get_db().events.aggregate(pipeline)
    ]


def get_summary(user_id=None):
    ping_db()
    events = get_db().events
    user_filter = _user_filter(user_id)
    total_games = events.count_documents({**user_filter, "event_name": "game_started"})
    total_revives = events.count_documents({**user_filter, "event_name": "revive_used"})
    total_jumps = events.count_documents({**user_filter, "event_name": "player_jumped"})
    total_slides = events.count_documents({**user_filter, "event_name": "player_slid"})
    lane_changes = events.count_documents({**user_filter, "event_name": "lane_changed"})
    total_crashes = events.count_documents({**user_filter, "event_name": "obstacle_hit"})
    game_overs = list(events.find({**user_filter, "event_name": "game_over"}, {"payload": 1}))
    coin_events = list(events.find({**user_filter, "event_name": "coin_collected"}, {"payload": 1}))
    reward_events = list(events.find({**user_filter, "event_name": "reward_collected"}, {"payload": 1}))

    total_score = sum(_payload(item).get("score", 0) for item in game_overs)
    total_coins = sum(_payload(item).get("count", 0) for item in coin_events)
    avg_score = round(total_score / len(game_overs), 2) if game_overs else 0
    best_score = max((_payload(item).get("score", 0) for item in game_overs), default=0)
    best_survival_time = max((_payload(item).get("run_time", 0) for item in game_overs), default=0)
    total_distance = sum(_payload(item).get("distance", _payload(item).get("score", 0)) for item in game_overs)
    best_distance = max((_payload(item).get("distance", _payload(item).get("score", 0)) for item in game_overs), default=0)
    total_rewards = len(reward_events)

    return {
        "total_games": total_games,
        "total_coins": total_coins,
        "total_revives": total_revives,
        "game_over_count": len(game_overs),
        "avg_score": avg_score,
        "best_score": best_score,
        "best_distance": best_distance,
        "total_distance": total_distance,
        "total_rewards": total_rewards,
        "best_survival_time": round(best_survival_time, 1),
        "total_jumps": total_jumps,
        "total_slides": total_slides,
        "lane_changes": lane_changes,
        "total_crashes": total_crashes,
        "revive_rate": round((total_revives / total_games) * 100, 1) if total_games else 0,
    }


def get_users():
    ping_db()
    pipeline = [
        {"$match": {"payload.user_id": {"$exists": True, "$ne": None}}},
        {
            "$group": {
                "_id": "$payload.user_id",
                "user_name": {"$last": "$payload.user_name"},
                "age_group": {"$last": "$payload.age_group"},
                "sessions": {"$addToSet": "$payload.session_id"},
                "events": {"$sum": 1},
                "games_started": {
                    "$sum": {"$cond": [{"$eq": ["$event_name", "game_started"]}, 1, 0]}
                },
                "game_overs": {
                    "$sum": {"$cond": [{"$eq": ["$event_name", "game_over"]}, 1, 0]}
                },
                "revives": {
                    "$sum": {"$cond": [{"$eq": ["$event_name", "revive_used"]}, 1, 0]}
                },
                "coins": {
                    "$sum": {
                        "$cond": [
                            {"$eq": ["$event_name", "coin_collected"]},
                            {"$ifNull": ["$payload.count", 0]},
                            0,
                        ]
                    }
                },
                "rewards": {
                    "$sum": {"$cond": [{"$eq": ["$event_name", "reward_collected"]}, 1, 0]}
                },
                "best_distance": {
                    "$max": {
                        "$cond": [
                            {"$eq": ["$event_name", "game_over"]},
                            {"$ifNull": ["$payload.distance", 0]},
                            0,
                        ]
                    }
                },
                "best_score": {
                    "$max": {
                        "$cond": [
                            {"$eq": ["$event_name", "game_over"]},
                            {"$ifNull": ["$payload.score", 0]},
                            0,
                        ]
                    }
                },
                "last_seen": {"$max": "$timestamp"},
            }
        },
        {"$sort": {"best_score": -1, "coins": -1, "events": -1}},
    ]

    users = []
    for index, item in enumerate(get_db().events.aggregate(pipeline), start=1):
        games_started = item.get("games_started", 0)
        revives = item.get("revives", 0)
        users.append({
            "rank": index,
            "user_id": item["_id"],
            "user_name": item.get("user_name") or "Unknown Player",
            "age_group": item.get("age_group") or "-",
            "session_count": len(item.get("sessions", [])),
            "event_count": item.get("events", 0),
            "games_started": games_started,
            "game_overs": item.get("game_overs", 0),
            "total_coins": item.get("coins", 0),
            "total_rewards": item.get("rewards", 0),
            "best_distance": item.get("best_distance", 0),
            "best_score": item.get("best_score", 0),
            "revives": revives,
            "revive_rate": round((revives / games_started) * 100, 1) if games_started else 0,
            "last_seen": item.get("last_seen"),
        })
    return users


def _favorite_lane(events):
    lanes = [str(_payload(event).get("lane")) for event in events if _payload(event).get("lane") is not None]
    if not lanes:
        return "Not enough data"
    return f"Lane {Counter(lanes).most_common(1)[0][0]}"


def _recent_runs(events, limit=5):
    return list(reversed(_runs_from_events(events)))[:limit]


def _action_summary(events):
    counts = Counter(event.get("event_name") for event in events)
    return {
        "movement": [
            {"key": "lane_changed", "label": "Lane Changes", "count": counts.get("lane_changed", 0)},
            {"key": "player_jumped", "label": "Jumps", "count": counts.get("player_jumped", 0)},
            {"key": "player_slid", "label": "Slides", "count": counts.get("player_slid", 0)},
        ],
        "survival": [
            {"key": "game_started", "label": "Runs Started", "count": counts.get("game_started", 0)},
            {"key": "obstacle_hit", "label": "Crashes", "count": counts.get("obstacle_hit", 0)},
            {"key": "revive_used", "label": "Revives Used", "count": counts.get("revive_used", 0)},
        ],
        "rewards": [
            {"key": "coin_collected", "label": "Coin Pickups", "count": counts.get("coin_collected", 0)},
            {
                "key": "coins_total",
                "label": "Coins Collected",
                "count": sum(_payload(event).get("count", 0) for event in events if event.get("event_name") == "coin_collected"),
            },
            {
                "key": "rewards_total",
                "label": "Rewards Collected",
                "count": sum(1 for event in events if event.get("event_name") == "reward_collected"),
            },
        ],
    }


def _insights(summary, events):
    counts = Counter(event.get("event_name") for event in events)
    insights = []
    jumps = counts.get("player_jumped", 0)
    slides = counts.get("player_slid", 0)
    lane_changes = counts.get("lane_changed", 0)
    coins = summary.get("total_coins", 0)
    games = summary.get("total_games", 0)
    crashes = summary.get("total_crashes", 0)

    if lane_changes > max(jumps, slides):
        insights.append("Aggressive mover: this player changes lanes more than they jump or slide.")
    elif jumps > slides:
        insights.append("Jump-heavy style: jumps are the preferred survival action.")
    elif slides > jumps:
        insights.append("Slide-heavy style: this player reacts low more often than high.")
    else:
        insights.append("Balanced controls: movement actions are distributed evenly so far.")

    if games and coins / games >= 8:
        insights.append("Reward-focused: coin collection is strong per run.")
    elif games:
        insights.append("Coin opportunity: player can improve by aiming for safer coin paths.")

    if games and crashes / games >= 0.8:
        insights.append("Failure pattern: most runs end in a crash, so obstacle readability matters here.")
    if summary.get("revive_rate", 0) > 40:
        insights.append("Persistent player: revive usage is high, so reward/revive design is valuable.")
    if not events:
        insights.append("No player events yet. Start a run to generate insights.")

    return insights[:4]


def get_player_dashboard(user_id):
    ping_db()
    events = _events_for_user(user_id)
    summary = get_summary(user_id=user_id)
    users = get_users()
    player = next((user for user in users if user["user_id"] == user_id), None)
    event_counts = get_event_counts(user_id=user_id)

    return {
        "player": player,
        "summary": {
            **summary,
            "favorite_lane": _favorite_lane(events),
            "rank": player.get("rank") if player else None,
        },
        "event_counts": event_counts,
        "action_summary": _action_summary(events),
        "insights": _insights(summary, events),
        "analytics_lab": _analytics_lab(summary, events),
        "recent_runs": _recent_runs(events),
        "leaderboard": users[:5],
    }
