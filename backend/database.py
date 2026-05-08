import os
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


class DatabaseUnavailable(RuntimeError):
    pass


@lru_cache
def get_client():
    try:
        from pymongo import MongoClient
    except ModuleNotFoundError as exc:
        raise DatabaseUnavailable(
            "pymongo is not installed. Run: pip install -r requirements.txt"
        ) from exc

    mongo_uri = os.getenv("MONGO_URI", "mongodb://localhost:27017")
    return MongoClient(mongo_uri, serverSelectionTimeoutMS=3000)


def get_db():
    db_name = os.getenv("DB_NAME", "roshine_game")
    return get_client()[db_name]


def ping_db():
    try:
        get_client().admin.command("ping")
    except Exception as exc:
        raise DatabaseUnavailable(
            "MongoDB is not reachable. Check backend/.env MONGO_URI and confirm MongoDB is running."
        ) from exc
    return True
