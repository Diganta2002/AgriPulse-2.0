import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Load .env from the backend folder (so it works regardless of where you run uvicorn from)
load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")

_BACKEND_DIR = Path(__file__).resolve().parent

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    f"sqlite:///{(_BACKEND_DIR / 'agripulse.db').as_posix()}",
)

if DATABASE_URL.startswith("sqlite:///./"):
    rel_db = DATABASE_URL.removeprefix("sqlite:///./")
    DATABASE_URL = f"sqlite:///{(_BACKEND_DIR / rel_db).as_posix()}"

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
