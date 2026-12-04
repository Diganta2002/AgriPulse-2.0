import os
import uuid
import hashlib
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.db_models import FarmParcel, Farmer
from backend.schemas import FarmParcelCreate, FarmParcelResponse, FarmParcelStatusUpdate
from jose import jwt, JWTError

router = APIRouter(prefix="/farms", tags=["Farm & Land Registration"])

SECRET_KEY = os.environ.get("JWT_SECRET", "agripulse-secret-key-2024")
ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")

# Directory for land deeds / Patta documents
UPLOADS_DOCS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "documents")
os.makedirs(UPLOADS_DOCS_DIR, exist_ok=True)


def extract_user_from_auth_header(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except (JWTError, Exception):
        return None


@router.post("/upload-document")
async def upload_farm_document(file: UploadFile = File(...)):
    """
    Upload official land deed / Patta / Khatian / RoR document (PDF, PNG, JPG).
    Calculates SHA-256 for document integrity verification and saves physically.
    """
    try:
        ext = "pdf"
        if "." in (file.filename or ""):
            ext = file.filename.rsplit(".", 1)[1].lower()
            if ext not in ["pdf", "jpg", "jpeg", "png", "webp"]:
                ext = "pdf"

        filename = f"deed_{uuid.uuid4().hex[:12]}.{ext}"
        filepath = os.path.join(UPLOADS_DOCS_DIR, filename)

        contents = await file.read()
        sha256_hash = hashlib.sha256(contents).hexdigest()

        with open(filepath, "wb") as buffer:
            buffer.write(contents)

        public_url = f"/uploads/documents/{filename}"
        return {
            "document_url": public_url,
            "document_hash": f"SHA256_{sha256_hash[:16]}",
            "filename": filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload land document: {str(e)}")


@router.post("", response_model=FarmParcelResponse, status_code=201)
def create_farm_parcel(
    data: FarmParcelCreate,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """Register farmer's land parcel with survey number, area, GPS location, and document proof."""
    farmer_id = data.farmer_id

    if not farmer_id:
        user_info = extract_user_from_auth_header(authorization)
        if user_info and user_info.get("sub"):
            try:
                farmer_id = int(user_info["sub"])
            except ValueError:
                farmer_id = None

    if not farmer_id:
        first_farmer = db.query(Farmer).first()
        if first_farmer:
            farmer_id = first_farmer.id
        else:
            raise HTTPException(status_code=400, detail="No registered farmer found to associate with this farm parcel.")

    farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail=f"Farmer with ID {farmer_id} not found")

    parcel = FarmParcel(
        farmer_id=farmer.id,
        farm_name=data.farm_name or "Main Farm",
        survey_number=data.survey_number,
        area_acres=float(data.area_acres),
        latitude=float(data.latitude),
        longitude=float(data.longitude),
        village=data.village or farmer.village,
        district=data.district or farmer.district,
        state=data.state or farmer.state,
        document_url=data.document_url,
        document_hash=data.document_hash,
        status="pending",
        admin_notes=None
    )

    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    return parcel


@router.get("", response_model=List[FarmParcelResponse])
def get_all_parcels(db: Session = Depends(get_db)):
    """Admin endpoint: Fetch all land parcels for government/officer verification."""
    return db.query(FarmParcel).order_by(FarmParcel.created_at.desc()).all()


@router.get("/farmer/{farmer_id}", response_model=List[FarmParcelResponse])
def get_farmer_parcels(farmer_id: int, db: Session = Depends(get_db)):
    """Fetch all registered land parcels belonging to a farmer."""
    return db.query(FarmParcel).filter(FarmParcel.farmer_id == farmer_id).order_by(FarmParcel.created_at.desc()).all()


@router.get("/{parcel_id}", response_model=FarmParcelResponse)
def get_parcel_by_id(parcel_id: int, db: Session = Depends(get_db)):
    parcel = db.query(FarmParcel).filter(FarmParcel.id == parcel_id).first()
    if not parcel:
        raise HTTPException(status_code=404, detail="Farm parcel not found")
    return parcel


@router.patch("/{parcel_id}/status", response_model=FarmParcelResponse)
def update_parcel_status(
    parcel_id: int,
    update: FarmParcelStatusUpdate,
    db: Session = Depends(get_db)
):
    """Government/Admin official endpoint to verify or reject land documents."""
    parcel = db.query(FarmParcel).filter(FarmParcel.id == parcel_id).first()
    if not parcel:
        raise HTTPException(status_code=404, detail="Farm parcel not found")

    parcel.status = update.status.lower()
    if update.admin_notes is not None:
        parcel.admin_notes = update.admin_notes

    db.commit()
    db.refresh(parcel)
    return parcel
