from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.dashboard import router as dashboard_router
from routes.sessions import router as sessions_router
from routes.track import router as track_router

app = FastAPI(title="Roshine Runner Analytics")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(track_router)
app.include_router(sessions_router)
app.include_router(dashboard_router)


@app.get("/")
def root():
    return {"ok": True, "app": "Roshine Runner Analytics"}
