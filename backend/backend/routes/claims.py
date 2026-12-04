import os
import shutil
import base64
import uuid
import hashlib
import re
from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.db_models import Claim, Farmer
from backend.schemas import ClaimSubmit, ClaimResponse, ClaimStatusUpdate
from jose import jwt, JWTError

router = APIRouter(prefix="/claims", tags=["Insurance Claims"])

SECRET_KEY = os.environ.get("JWT_SECRET", "agripulse-secret-key-2024")
ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")

# Target physical upload directory on server
UPLOADS_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "claims")
os.makedirs(UPLOADS_DIR, exist_ok=True)


def extract_user_from_auth_header(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except (JWTError, Exception):
        return None


def save_base64_image_to_file(base64_str: str) -> str:
    """Decodes a Base64 data URL and writes a physical .jpg/.png file into backend/uploads/claims/."""
    try:
        # Match data:image/(png|jpeg|jpg|webp);base64,...
        match = re.match(r'^data:image/(\w+);base64,(.+)$', base64_str)
        if match:
            ext = match.group(1).lower()
            if ext == 'jpeg':
                ext = 'jpg'
            raw_data = base64.b64decode(match.group(2))
        else:
            # Fallback raw base64
            ext = 'jpg'
            raw_data = base64.b64decode(base64_str)

        filename = f"evidence_{uuid.uuid4().hex[:10]}.{ext}"
        filepath = os.path.join(UPLOADS_DIR, filename)

        with open(filepath, "wb") as f:
            f.write(raw_data)

        # Return the public static URL path
        return f"/uploads/claims/{filename}"
    except Exception as e:
        print(f"Error saving base64 image: {e}")
        return base64_str


@router.post("/upload-evidence")
async def upload_claim_evidence(file: UploadFile = File(...)):
    """
    Direct multipart/form-data image upload endpoint (Ideal for Flutter Mobile App & Web Camera).
    Saves the physical file to backend/uploads/claims/ and returns the public URL.
    """
    try:
        # Extract extension
        ext = "jpg"
        if "." in (file.filename or ""):
            ext = file.filename.rsplit(".", 1)[1].lower()
            if ext not in ["jpg", "jpeg", "png", "webp"]:
                ext = "jpg"

        filename = f"evidence_{uuid.uuid4().hex[:10]}.{ext}"
        filepath = os.path.join(UPLOADS_DIR, filename)

        # Read file contents and compute hash
        contents = await file.read()
        sha256_hash = hashlib.sha256(contents).hexdigest()

        # Write to physical disk
        with open(filepath, "wb") as buffer:
            buffer.write(contents)

        public_url = f"/uploads/claims/{filename}"
        return {
            "image_url": public_url,
            "image_hash": f"SHA256_{sha256_hash[:16]}",
            "filename": filename
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save uploaded photo: {str(e)}")


@router.post("", response_model=ClaimResponse, status_code=201)
@router.post("/submit", response_model=ClaimResponse, status_code=201)
def submit_claim(
    data: ClaimSubmit,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    # 1. Resolve farmer ID
    farmer_id = data.farmer_id
    
    # Try getting from Authorization Bearer token if not explicitly provided
    if not farmer_id:
        user_info = extract_user_from_auth_header(authorization)
        if user_info and user_info.get("sub"):
            try:
                farmer_id = int(user_info["sub"])
            except ValueError:
                farmer_id = None
    
    # If still not found, fallback to the first active farmer in DB (e.g. demo farmer)
    if not farmer_id:
        first_farmer = db.query(Farmer).first()
        if first_farmer:
            farmer_id = first_farmer.id
        else:
            raise HTTPException(status_code=400, detail="No registered farmer found to associate this claim with.")
    
    # Verify that the farmer exists
    farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail=f"Farmer with ID {farmer_id} not found")

    # 2. Process image_path: If base64, save to physical folder and store clean URL
    final_image_path = data.image_path
    if final_image_path and final_image_path.startswith("data:image"):
        final_image_path = save_base64_image_to_file(final_image_path)

    # 3. Construct Claim record
    new_claim = Claim(
        farmer_id=farmer.id,
        crop_cycle_id=data.crop_cycle_id,
        damage_type=data.damage_type,
        estimated_loss=float(data.estimated_loss),
        affected_area=float(data.affected_area),
        date_of_damage=data.date_of_damage,
        description=data.description or f"Crop damage reported for {data.damage_type}",
        latitude=float(data.latitude),
        longitude=float(data.longitude),
        image_hash=data.image_hash or "img_hash_default",
        image_path=final_image_path,
        status="pending",
        admin_note=None
    )
    
    db.add(new_claim)
    db.commit()
    db.refresh(new_claim)

    return new_claim


@router.get("", response_model=List[ClaimResponse])
def get_all_claims(db: Session = Depends(get_db)):
    """Retrieve all claims in system (for admin & overall reporting)"""
    return db.query(Claim).order_by(Claim.submitted_at.desc()).all()


@router.get("/farmer/{farmer_id}", response_model=List[ClaimResponse])
def get_farmer_claims(farmer_id: int, db: Session = Depends(get_db)):
    """Retrieve all insurance claims submitted by a specific farmer"""
    return db.query(Claim).filter(Claim.farmer_id == farmer_id).order_by(Claim.submitted_at.desc()).all()


@router.get("/{claim_id}", response_model=ClaimResponse)
def get_claim_by_id(claim_id: int, db: Session = Depends(get_db)):
    """Retrieve detailed data for a specific claim"""
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail=f"Claim with ID {claim_id} not found")
    return claim


@router.patch("/{claim_id}/status", response_model=ClaimResponse)
def update_claim_status(
    claim_id: int,
    update: ClaimStatusUpdate,
    db: Session = Depends(get_db)
):
    """Admin endpoint to approve, reject, or flag a claim with notes"""
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail=f"Claim with ID {claim_id} not found")
    
    claim.status = update.status.lower()
    if update.admin_note is not None:
        claim.admin_note = update.admin_note
        
    db.commit()
    db.refresh(claim)
    return claim
