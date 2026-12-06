import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.database import engine, Base
from backend.routes import auth, claims, weather, recommend, farms, crops, marketplace, disease
# Import models so SQLAlchemy registers them before create_all
from backend import db_models  # noqa: F401
from backend.seed import seed_defaults

app = FastAPI(
    title="AgriPulse API",
    description="Smart Agriculture Management System with Insurance Support",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https?://.*$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Physical uploads folder paths
UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "uploads")
for sub in ["claims", "documents", "crops", "marketplace", "disease"]:
    os.makedirs(os.path.join(UPLOADS_DIR, sub), exist_ok=True)

# Mount static uploads directory
from fastapi.staticfiles import StaticFiles
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# Create tables, seed demo data, and warm up AI models on startup
@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    seed_defaults()
    recommend.warm_up_model()
    print("\n" + "=" * 60)
    print("  AgriPulse Unified Server (Backend + Frontend) is running:")
    print("  - Web App:        http://localhost:8000")
    print("  - API Docs:       http://localhost:8000/docs")
    print("  - Health Check:   http://localhost:8000/health")
    print("=" * 60 + "\n")

app.include_router(auth.router)
app.include_router(claims.router)
app.include_router(weather.router)
app.include_router(recommend.router)
app.include_router(farms.router)
app.include_router(crops.router)
app.include_router(marketplace.router)
app.include_router(disease.router)


@app.get("/api")
def api_root():
    return {
        "message": "AgriPulse API is running",
        "version": "1.0.0",
        "docs": "/docs",
    }


@app.get("/config/maps-key")
def get_maps_key():
    load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env", override=True)
    return {"key": os.environ.get("GOOGLE_MAPS_API_KEY", "")}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


# Serve frontend static files from the same FastAPI server (unified single-port deployment)
FRONTEND_DIR = Path(__file__).resolve().parent.parent.parent / "frontend" / "frontend"
if FRONTEND_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
