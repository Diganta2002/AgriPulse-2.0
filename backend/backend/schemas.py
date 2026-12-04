from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

# ── AUTH ─────────────────────────────────────────────

class FarmerRegister(BaseModel):
    name: str
    phone: str
    password: str
    aadhar: str
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    land_area: Optional[float] = None


class FarmerLogin(BaseModel):
    # Accepts 12-digit Aadhaar OR 10-digit Phone
    identifier: Optional[str] = None
    phone: Optional[str] = None
    password: str


class AdminLogin(BaseModel):
    # Only Admin ID (e.g. AGRI-ADM-01)
    admin_id: Optional[str] = None
    phone: Optional[str] = None
    password: str


class BuyerRegister(BaseModel):
    name: str
    phone: str
    password: str
    email: Optional[str] = None
    address: Optional[str] = None


class BuyerLogin(BaseModel):
    # Mobile number
    phone: Optional[str] = None
    identifier: Optional[str] = None
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    name: str
    id: Optional[int] = None


class FarmerForgotPassword(BaseModel):
    aadhar: str
    phone: Optional[str] = None
    new_password: str


class AdminForgotPassword(BaseModel):
    admin_id: str
    name: str
    new_password: str


class BuyerForgotPassword(BaseModel):
    phone: str
    email: Optional[str] = None
    new_password: str


# ── CROP RECOMMENDATION ───────────────────────────────

class SoilInput(BaseModel):
    N: float
    P: float
    K: float
    ph: float
    temperature: float
    humidity: float
    rainfall: float


class RecommendationResult(BaseModel):
    crops: List[str]
    confidence: List[float]


# ── DISEASE DETECTION ─────────────────────────────────

class DiseaseResult(BaseModel):
    disease: str
    confidence: float
    treatment: str
    is_healthy: bool


# ── INSURANCE CLAIMS ──────────────────────────────────

class ClaimSubmit(BaseModel):
    farmer_id: Optional[int] = None
    crop_cycle_id: Optional[int] = None
    damage_type: str
    estimated_loss: float
    affected_area: float
    date_of_damage: str
    description: Optional[str] = None
    latitude: float
    longitude: float
    image_hash: Optional[str] = "img_hash_default"
    image_path: Optional[str] = None


class ClaimResponse(BaseModel):
    id: int
    farmer_id: int
    crop_cycle_id: Optional[int] = None
    damage_type: str
    estimated_loss: float
    affected_area: float
    date_of_damage: str
    description: Optional[str] = None
    latitude: float
    longitude: float
    image_hash: Optional[str] = None
    image_path: Optional[str] = None
    status: str
    admin_note: Optional[str] = None
    submitted_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class ClaimStatusUpdate(BaseModel):
    status: str
    admin_note: Optional[str] = None


# ── FARM PARCELS (LAND REGISTRATION) ──────────────────

class FarmParcelCreate(BaseModel):
    farmer_id: Optional[int] = None
    farm_name: Optional[str] = "Main Farm"
    survey_number: Optional[str] = None
    area_acres: float
    latitude: float
    longitude: float
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    document_url: Optional[str] = None
    document_hash: Optional[str] = None


class FarmParcelResponse(BaseModel):
    id: int
    farmer_id: int
    farm_name: str
    survey_number: Optional[str] = None
    area_acres: float
    latitude: float
    longitude: float
    village: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    document_url: Optional[str] = None
    document_hash: Optional[str] = None
    status: str
    admin_notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class FarmParcelStatusUpdate(BaseModel):
    status: str
    admin_notes: Optional[str] = None


# ── CROP CYCLE & TIMELINE AUDIT ENGINE ────────────────

class CropCycleCreate(BaseModel):
    farmer_id: Optional[int] = None
    farm_id: Optional[int] = None
    crop_name: str
    variety: Optional[str] = None
    sowing_date: str
    expected_harvest_date: Optional[str] = None
    area_sown: float
    season: Optional[str] = None


class CropTimelineLogCreate(BaseModel):
    week_number: int
    growth_stage: str
    photo_url: str
    photo_hash: Optional[str] = "hash_default"
    latitude: float
    longitude: float
    health_status: Optional[str] = "healthy"
    notes: Optional[str] = None


class CropTimelineLogResponse(BaseModel):
    id: int
    crop_cycle_id: int
    week_number: int
    growth_stage: str
    photo_url: str
    photo_hash: str
    latitude: float
    longitude: float
    health_status: str
    notes: Optional[str] = None
    logged_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class CropCycleResponse(BaseModel):
    id: int
    farmer_id: int
    farm_id: Optional[int] = None
    crop_name: str
    variety: Optional[str] = None
    sowing_date: str
    expected_harvest_date: Optional[str] = None
    area_sown: float
    season: Optional[str] = None
    status: str
    created_at: Optional[datetime] = None
    timeline_logs: Optional[List[CropTimelineLogResponse]] = []

    class Config:
        from_attributes = True


class CropCycleStatusUpdate(BaseModel):
    status: str  # active, harvested, claimed_damage


# ── MARKETPLACE (PRODUCE DIRECT SALE) ─────────────────

class MarketListingCreate(BaseModel):
    farmer_id: Optional[int] = None
    crop_cycle_id: Optional[int] = None
    crop_name: str
    variety: Optional[str] = None
    quantity: float
    unit: Optional[str] = "Quintal"
    price_per_unit: float
    harvest_date: Optional[str] = None
    description: Optional[str] = None
    photo_url: Optional[str] = None
    contact_phone: str
    delivery_options: Optional[str] = "Farm Pickup / Local Delivery"


class MarketListingResponse(BaseModel):
    id: int
    farmer_id: int
    crop_cycle_id: Optional[int] = None
    crop_name: str
    variety: Optional[str] = None
    quantity: float
    unit: str
    price_per_unit: float
    harvest_date: Optional[str] = None
    description: Optional[str] = None
    photo_url: Optional[str] = None
    contact_phone: str
    delivery_options: str
    status: str
    created_at: Optional[datetime] = None
    # If linked to a crop cycle, indicates verified cultivation history
    is_verified_cultivation: Optional[bool] = False
    farmer_name: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    distance_km: Optional[float] = None

    class Config:
        from_attributes = True


class MarketListingStatusUpdate(BaseModel):
    status: str

