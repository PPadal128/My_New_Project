from typing import Any

from pydantic import BaseModel, Field


class TrackEvent(BaseModel):
    event_name: str = Field(..., min_length=1, max_length=80)
    payload: dict[str, Any] = Field(default_factory=dict)
    timestamp: str
