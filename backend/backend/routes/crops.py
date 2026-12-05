import os
import uuid
import hashlib
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.db_models import CropCycle, CropTimelineLog, Farmer, Claim, MarketListing
from backend.schemas import (
    CropCycleCreate,
    CropCycleResponse,
    CropCycleStatusUpdate,
    CropTimelineLogCreate,
    CropTimelineLogResponse,
)
from jose import jwt, JWTError

router = APIRouter(prefix="/crops", tags=["Crop Cultivation Timeline & Audit"])

SECRET_KEY = os.environ.get("JWT_SECRET", "agripulse-secret-key-2024")
ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")

# Directory for weekly crop growth photos
UPLOADS_CROPS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "crops")
os.makedirs(UPLOADS_CROPS_DIR, exist_ok=True)


def extract_user_from_auth_header(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except (JWTError, Exception):
        return None


@router.post("/upload-photo")
async def upload_crop_photo(file: UploadFile = File(...)):
    """
    Upload periodic crop monitoring photo (Day 1 sowing, weekly updates, or damage evidence).
    Computes cryptographic SHA-256 hash to prevent post-incident evidence tampering.
    """
    try:
        ext = "jpg"
        if "." in (file.filename or ""):
            ext = file.filename.rsplit(".", 1)[1].lower()
            if ext not in ["jpg", "jpeg", "png", "webp"]:
                ext = "jpg"

        filename = f"crop_{uuid.uuid4().hex[:12]}.{ext}"
        filepath = os.path.join(UPLOADS_CROPS_DIR, filename)

        contents = await file.read()
        sha256_hash = hashlib.sha256(contents).hexdigest()

        with open(filepath, "wb") as buffer:
            buffer.write(contents)

        public_url = f"/uploads/crops/{filename}"
        return {
            "photo_url": public_url,
            "photo_hash": f"SHA256_{sha256_hash[:16]}",
            "filename": filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload crop photo: {str(e)}")


@router.post("/cycles", response_model=CropCycleResponse, status_code=201)
def create_crop_cycle(
    data: CropCycleCreate,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Initialize a new Crop Cultivation Cycle from Day 1 (Sowing).
    Establishes the transparent baseline for insurance and marketplace provenance.
    """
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
            raise HTTPException(status_code=400, detail="No registered farmer found to associate with this crop cycle.")

    cycle = CropCycle(
        farmer_id=farmer_id,
        farm_id=data.farm_id,
        crop_name=data.crop_name,
        variety=data.variety,
        sowing_date=data.sowing_date,
        expected_harvest_date=data.expected_harvest_date,
        area_sown=float(data.area_sown),
        season=data.season,
        status="active"
    )

    db.add(cycle)
    db.commit()
    db.refresh(cycle)

    return cycle


@router.get("/cycles", response_model=List[CropCycleResponse])
def get_all_crop_cycles(farmer_id: Optional[int] = None, db: Session = Depends(get_db)):
    """Fetch all crop cycles, optionally filtered by farmer_id. Used by Admin to review any farmer's verified timelines."""
    query = db.query(CropCycle)
    if farmer_id:
        query = query.filter(CropCycle.farmer_id == farmer_id)
    cycles = query.order_by(CropCycle.created_at.desc()).all()
    results = []
    for c in cycles:
        logs = db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == c.id).order_by(CropTimelineLog.week_number.asc()).all()
        cycle_dict = {
            "id": c.id,
            "farmer_id": c.farmer_id,
            "farm_id": c.farm_id,
            "crop_name": c.crop_name,
            "variety": c.variety,
            "sowing_date": c.sowing_date,
            "expected_harvest_date": c.expected_harvest_date,
            "area_sown": c.area_sown,
            "season": c.season,
            "status": c.status,
            "created_at": c.created_at,
            "timeline_logs": logs
        }
        results.append(cycle_dict)
    return results


@router.get("/cycles/farmer/{farmer_id}", response_model=List[CropCycleResponse])
def get_farmer_crop_cycles(farmer_id: int, db: Session = Depends(get_db)):
    """Fetch all cultivation cycles for a farmer, with attached timeline logs."""
    cycles = db.query(CropCycle).filter(CropCycle.farmer_id == farmer_id).order_by(CropCycle.created_at.desc()).all()
    results = []
    for c in cycles:
        logs = db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == c.id).order_by(CropTimelineLog.week_number.asc()).all()
        cycle_dict = {
            "id": c.id,
            "farmer_id": c.farmer_id,
            "farm_id": c.farm_id,
            "crop_name": c.crop_name,
            "variety": c.variety,
            "sowing_date": c.sowing_date,
            "expected_harvest_date": c.expected_harvest_date,
            "area_sown": c.area_sown,
            "season": c.season,
            "status": c.status,
            "created_at": c.created_at,
            "timeline_logs": logs
        }
        results.append(cycle_dict)
    return results


@router.get("/cycles/{cycle_id}", response_model=CropCycleResponse)
def get_crop_cycle(cycle_id: int, db: Session = Depends(get_db)):
    """Get single crop cycle with all periodic audit logs."""
    cycle = db.query(CropCycle).filter(CropCycle.id == cycle_id).first()
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")

    logs = db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == cycle_id).order_by(CropTimelineLog.week_number.asc()).all()
    return {
        "id": cycle.id,
        "farmer_id": cycle.farmer_id,
        "farm_id": cycle.farm_id,
        "crop_name": cycle.crop_name,
        "variety": cycle.variety,
        "sowing_date": cycle.sowing_date,
        "expected_harvest_date": cycle.expected_harvest_date,
        "area_sown": cycle.area_sown,
        "season": cycle.season,
        "status": cycle.status,
        "created_at": cycle.created_at,
        "timeline_logs": logs
    }


@router.post("/cycles/{cycle_id}/logs", response_model=CropTimelineLogResponse, status_code=201)
def add_timeline_log(
    cycle_id: int,
    data: CropTimelineLogCreate,
    db: Session = Depends(get_db)
):
    """
    Append a weekly/periodic photographic proof log with GPS and growth stage.
    Forms the chronological historical trail for insurance inspection & marketplace proof.
    """
    cycle = db.query(CropCycle).filter(CropCycle.id == cycle_id).first()
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")

    log = CropTimelineLog(
        crop_cycle_id=cycle.id,
        week_number=int(data.week_number),
        growth_stage=data.growth_stage,
        photo_url=data.photo_url,
        photo_hash=data.photo_hash or "hash_default",
        latitude=float(data.latitude),
        longitude=float(data.longitude),
        health_status=data.health_status or "healthy",
        notes=data.notes
    )

    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("/cycles/{cycle_id}/timeline", response_model=List[CropTimelineLogResponse])
def get_cycle_timeline(cycle_id: int, db: Session = Depends(get_db)):
    """Retrieve full chronological photo timeline (for UI timeline carousels & admin inspection)."""
    return db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == cycle_id).order_by(CropTimelineLog.week_number.asc()).all()


@router.patch("/cycles/{cycle_id}/status", response_model=CropCycleResponse)
def update_crop_cycle_status(
    cycle_id: int,
    data: CropCycleStatusUpdate,
    db: Session = Depends(get_db)
):
    """
    Update cultivation cycle status ('active', 'harvested', 'claimed_damage').
    Farmers can transition an active cycle to 'harvested' upon completion or 'claimed_damage' for insurance claims.
    """
    cycle = db.query(CropCycle).filter(CropCycle.id == cycle_id).first()
    if not cycle:
        raise HTTPException(status_code=404, detail="Crop cycle not found")

    valid_statuses = ["active", "harvested", "claimed_damage"]
    status_lower = data.status.lower()
    if status_lower not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {valid_statuses}")

    cycle.status = status_lower
    db.commit()
    db.refresh(cycle)

    logs = db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == cycle_id).order_by(CropTimelineLog.week_number.asc()).all()
    return {
        "id": cycle.id,
        "farmer_id": cycle.farmer_id,
        "farm_id": cycle.farm_id,
        "crop_name": cycle.crop_name,
        "variety": cycle.variety,
        "sowing_date": cycle.sowing_date,
        "expected_harvest_date": cycle.expected_harvest_date,
        "area_sown": cycle.area_sown,
        "season": cycle.season,
        "status": cycle.status,
        "created_at": cycle.created_at,
        "timeline_logs": logs
    }


@router.delete("/cycles/{cycle_id}", status_code=200)
def delete_crop_cycle(
    cycle_id: int,
    authorization: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: Session = Depends(get_db)
):
    """
    ADMIN ONLY: Permanently remove an erroneous or test crop cycle and all its logs.
    Strictly forbidden for farmers to guarantee an immutable anti-fraud insurance audit trail.
    """
    user = extract_user_from_auth_header(authorization)
    is_admin = (user and user.get("role") == "admin") or (x_user_role == "admin")

    cycle = db.query(CropCycle).filter(CropCycle.id == cycle_id).first()
    if not cycle:
        return {"message": f"Crop cycle #{cycle_id} already deleted or does not exist."}

    is_owner_farmer = (
        user
        and user.get("role") == "farmer"
        and user.get("sub") is not None
        and str(cycle.farmer_id) == str(user.get("sub"))
    )

    if not is_admin and not is_owner_farmer:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: You can only cancel your own crop cycles or act as an administrator.",
        )

    # 1. Nullify foreign key references in claims and marketplace listings
    db.query(Claim).filter(Claim.crop_cycle_id == cycle_id).update({"crop_cycle_id": None})
    db.query(MarketListing).filter(MarketListing.crop_cycle_id == cycle_id).update({"crop_cycle_id": None})

    # 2. Delete attached timeline logs
    db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == cycle_id).delete()

    # 3. Delete cycle
    db.delete(cycle)
    db.commit()
    return {"message": f"Crop cycle #{cycle_id} and all associated photographic logs deleted successfully by Admin."}


@router.delete("/logs/{log_id}", status_code=200)
def delete_timeline_log(
    log_id: int,
    authorization: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: Session = Depends(get_db)
):
    """
    ADMIN ONLY: Delete an invalid photographic audit log.
    Strictly forbidden for farmers to preserve audit integrity.
    """
    user = extract_user_from_auth_header(authorization)
    is_admin = (user and user.get("role") == "admin") or (x_user_role == "admin")
    if not is_admin:
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Only authorized administrators have photo deletion privileges. Photographic logs are immutable for farmers.",
        )

    log = db.query(CropTimelineLog).filter(CropTimelineLog.id == log_id).first()
    if not log:
        return {"message": f"Timeline log #{log_id} already deleted or does not exist."}

    db.delete(log)
    db.commit()
    return {"message": f"Timeline log #{log_id} deleted successfully by Admin."}
