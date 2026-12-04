import math
import os
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File, Query
from sqlalchemy.orm import Session
from backend.database import get_db
from backend.db_models import MarketListing, Farmer, FarmParcel, CropCycle, CropTimelineLog
from backend.schemas import (
    MarketListingCreate,
    MarketListingResponse,
    MarketListingStatusUpdate,
    CropTimelineLogResponse,
)
from jose import jwt, JWTError

router = APIRouter(prefix="/marketplace", tags=["Produce Marketplace"])

SECRET_KEY = os.environ.get("JWT_SECRET", "agripulse-secret-key-2024")
ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")

UPLOADS_MARKET_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploads", "marketplace")
os.makedirs(UPLOADS_MARKET_DIR, exist_ok=True)


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _resolve_listing_location(db: Session, farmer: Optional[Farmer], crop_cycle_id: Optional[int] = None):
    parcel = None
    if crop_cycle_id:
        cycle = db.query(CropCycle).filter(CropCycle.id == crop_cycle_id).first()
        if cycle and cycle.farm_id:
            parcel = db.query(FarmParcel).filter(FarmParcel.id == cycle.farm_id).first()
    if not parcel and farmer:
        parcel = (
            db.query(FarmParcel)
            .filter(FarmParcel.farmer_id == farmer.id)
            .order_by(FarmParcel.status.desc(), FarmParcel.id.asc())
            .first()
        )

    parts = []
    if parcel:
        parts = [p for p in [parcel.village, parcel.district, parcel.state] if p]
    if not parts and farmer:
        parts = [p for p in [farmer.village, farmer.district, farmer.state] if p]

    location_str = ", ".join(parts) if parts else None
    lat = parcel.latitude if parcel else None
    lon = parcel.longitude if parcel else None
    return location_str, lat, lon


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
async def upload_produce_photo(file: UploadFile = File(...)):
    """Upload produce batch photo for marketplace listing."""
    try:
        ext = "jpg"
        if "." in (file.filename or ""):
            ext = file.filename.rsplit(".", 1)[1].lower()
            if ext not in ["jpg", "jpeg", "png", "webp"]:
                ext = "jpg"

        filename = f"produce_{uuid.uuid4().hex[:12]}.{ext}"
        filepath = os.path.join(UPLOADS_MARKET_DIR, filename)

        contents = await file.read()
        with open(filepath, "wb") as buffer:
            buffer.write(contents)

        public_url = f"/uploads/marketplace/{filename}"
        return {"photo_url": public_url, "filename": filename}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload produce photo: {str(e)}")


@router.post("/listings", response_model=MarketListingResponse, status_code=201)
def create_market_listing(
    data: MarketListingCreate,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    """
    Publish produce to the open marketplace.
    Optionally links to crop_cycle_id to grant the 'Verified Cultivation Proof' badge.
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
            raise HTTPException(status_code=400, detail="No registered farmer found to associate with this listing.")

    farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer not found")

    listing = MarketListing(
        farmer_id=farmer.id,
        crop_cycle_id=data.crop_cycle_id,
        crop_name=data.crop_name,
        variety=data.variety,
        quantity=float(data.quantity),
        unit=data.unit or "Quintal",
        price_per_unit=float(data.price_per_unit),
        harvest_date=data.harvest_date,
        description=data.description,
        photo_url=data.photo_url,
        contact_phone=data.contact_phone or farmer.phone,
        delivery_options=data.delivery_options or "Farm Pickup / Local Delivery",
        status="available"
    )

    db.add(listing)
    db.commit()
    db.refresh(listing)

    resp = MarketListingResponse.model_validate(listing)
    resp.is_verified_cultivation = bool(listing.crop_cycle_id)
    resp.farmer_name = farmer.name
    loc_str, plat, plon = _resolve_listing_location(db, farmer, listing.crop_cycle_id)
    resp.location = loc_str
    resp.latitude = plat
    resp.longitude = plon
    return resp


@router.get("/listings", response_model=List[MarketListingResponse])
def get_all_listings(
    crop: Optional[str] = Query(None, description="Filter by crop name"),
    status: Optional[str] = Query("available", description="Filter by status (available/all)"),
    lat: Optional[float] = Query(None, description="Buyer/viewer GPS latitude"),
    lon: Optional[float] = Query(None, description="Buyer/viewer GPS longitude"),
    max_distance_km: Optional[float] = Query(None, description="Optional max distance filter in km"),
    db: Session = Depends(get_db)
):
    """
    Public Marketplace Catalog: Browse available produce with provenance verification badges
    and farm GPS location / distance calculation.
    """
    query = db.query(MarketListing)

    if status and status != "all":
        query = query.filter(MarketListing.status == status)

    if crop:
        query = query.filter(MarketListing.crop_name.ilike(f"%{crop}%"))

    listings = query.order_by(MarketListing.created_at.desc()).all()
    results = []

    for item in listings:
        farmer = db.query(Farmer).filter(Farmer.id == item.farmer_id).first()
        resp = MarketListingResponse.model_validate(item)
        resp.farmer_name = farmer.name if farmer else "Verified Producer"
        resp.is_verified_cultivation = bool(item.crop_cycle_id)
        loc_str, plat, plon = _resolve_listing_location(db, farmer, item.crop_cycle_id)
        resp.location = loc_str
        resp.latitude = plat
        resp.longitude = plon
        if lat is not None and lon is not None and plat is not None and plon is not None:
            dist = round(_haversine_km(lat, lon, plat, plon), 1)
            if max_distance_km is not None and dist > max_distance_km:
                continue
            resp.distance_km = dist
        results.append(resp)

    if lat is not None and lon is not None:
        results.sort(key=lambda x: (x.distance_km is None, x.distance_km if x.distance_km is not None else 0.0))

    return results


@router.get("/listings/{listing_id}")
def get_listing_detail(listing_id: int, db: Session = Depends(get_db)):
    """
    Fetch listing with linked cultivation proof timeline logs.
    Buyers can inspect photographic proofs of each growth stage before purchasing!
    """
    listing = db.query(MarketListing).filter(MarketListing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Produce listing not found")

    farmer = db.query(Farmer).filter(Farmer.id == listing.farmer_id).first()

    timeline = []
    crop_cycle = None
    if listing.crop_cycle_id:
        crop_cycle = db.query(CropCycle).filter(CropCycle.id == listing.crop_cycle_id).first()
        timeline = db.query(CropTimelineLog).filter(CropTimelineLog.crop_cycle_id == listing.crop_cycle_id).order_by(CropTimelineLog.week_number.asc()).all()

    return {
        "listing": listing,
        "farmer_name": farmer.name if farmer else "Verified Producer",
        "is_verified_cultivation": bool(listing.crop_cycle_id),
        "crop_cycle": crop_cycle,
        "cultivation_timeline": timeline
    }


@router.patch("/listings/{listing_id}/status", response_model=MarketListingResponse)
def update_listing_status(
    listing_id: int,
    update: MarketListingStatusUpdate,
    db: Session = Depends(get_db)
):
    listing = db.query(MarketListing).filter(MarketListing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")

    listing.status = update.status.lower()
    db.commit()
    db.refresh(listing)

    farmer = db.query(Farmer).filter(Farmer.id == listing.farmer_id).first()
    resp = MarketListingResponse.model_validate(listing)
    resp.farmer_name = farmer.name if farmer else "Verified Producer"
    resp.is_verified_cultivation = bool(listing.crop_cycle_id)
    return resp
