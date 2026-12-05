from sqlalchemy import Column, Integer, String, Float, DateTime, Text, ForeignKey
from sqlalchemy.sql import func
from backend.database import Base


class Farmer(Base):
    __tablename__ = "farmers"

    id          = Column(Integer, primary_key=True, index=True)
    name        = Column(String, nullable=False)
    phone       = Column(String, unique=True, nullable=False, index=True)
    password    = Column(String, nullable=False)
    aadhar      = Column(String, unique=True, nullable=False)
    village     = Column(String, nullable=True)
    district    = Column(String, nullable=True)
    state       = Column(String, nullable=True)
    land_area   = Column(Float, nullable=True)
    is_verified = Column(String, default="pending")
    created_at  = Column(DateTime(timezone=True), server_default=func.now())


class Admin(Base):
    __tablename__ = "admins"

    id         = Column(Integer, primary_key=True, index=True)
    admin_id   = Column(String, unique=True, nullable=True, index=True)
    name       = Column(String, nullable=False)
    phone      = Column(String, unique=True, nullable=True, index=True)
    password   = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Buyer(Base):
    __tablename__ = "buyers"

    id         = Column(Integer, primary_key=True, index=True)
    name       = Column(String, nullable=False)
    email      = Column(String, unique=True, nullable=False, index=True)
    phone      = Column(String, unique=True, nullable=False, index=True)
    password   = Column(String, nullable=False)
    address    = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class FarmParcel(Base):
    __tablename__ = "farm_parcels"

    id            = Column(Integer, primary_key=True, index=True)
    farmer_id     = Column(Integer, ForeignKey("farmers.id"), nullable=False)
    farm_name     = Column(String, default="Main Farm")
    survey_number = Column(String, nullable=True)  # Khasra/Dag/Survey number
    area_acres    = Column(Float, nullable=False)
    latitude      = Column(Float, nullable=False)
    longitude     = Column(Float, nullable=False)
    village       = Column(String, nullable=True)
    district      = Column(String, nullable=True)
    state         = Column(String, nullable=True)
    document_url  = Column(String, nullable=True)  # Land deed / Patta file path
    document_hash = Column(String, nullable=True)  # SHA-256 integrity hash
    status        = Column(String, default="pending")  # pending, verified, rejected
    admin_notes   = Column(Text, nullable=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())


class CropCycle(Base):
    __tablename__ = "crop_cycles"

    id                    = Column(Integer, primary_key=True, index=True)
    farmer_id             = Column(Integer, ForeignKey("farmers.id"), nullable=False)
    farm_id               = Column(Integer, ForeignKey("farm_parcels.id"), nullable=True)
    crop_name             = Column(String, nullable=False)
    variety               = Column(String, nullable=True)
    sowing_date           = Column(String, nullable=False)  # YYYY-MM-DD
    expected_harvest_date = Column(String, nullable=True)
    area_sown             = Column(Float, nullable=False)  # in acres
    season                = Column(String, nullable=True)  # Kharif, Rabi, Zaid
    status                = Column(String, default="active")  # active, harvested, claimed_damage
    created_at            = Column(DateTime(timezone=True), server_default=func.now())


class CropTimelineLog(Base):
    __tablename__ = "crop_timeline_logs"

    id            = Column(Integer, primary_key=True, index=True)
    crop_cycle_id = Column(Integer, ForeignKey("crop_cycles.id"), nullable=False)
    week_number   = Column(Integer, nullable=False)  # 0 = Day 1 Sowing, 1 = Week 1, etc.
    growth_stage  = Column(String, nullable=False)  # Sowing, Germination, Vegetative, Flowering, Maturity
    photo_url     = Column(String, nullable=False)
    photo_hash    = Column(String, nullable=False)  # SHA-256 for audit trail
    latitude      = Column(Float, nullable=False)
    longitude     = Column(Float, nullable=False)
    health_status = Column(String, default="healthy")  # healthy, mild_stress, diseased, damaged
    notes         = Column(Text, nullable=True)
    logged_at     = Column(DateTime(timezone=True), server_default=func.now())


class Claim(Base):
    __tablename__ = "claims"

    id             = Column(Integer, primary_key=True, index=True)
    farmer_id      = Column(Integer, ForeignKey("farmers.id"), nullable=False)
    crop_cycle_id  = Column(Integer, ForeignKey("crop_cycles.id"), nullable=True)
    damage_type    = Column(String, nullable=False)
    estimated_loss = Column(Float, nullable=False)
    affected_area  = Column(Float, nullable=False)
    date_of_damage = Column(String, nullable=False)
    description    = Column(Text, nullable=True)
    latitude       = Column(Float, nullable=False)
    longitude      = Column(Float, nullable=False)
    image_hash     = Column(String, nullable=False)
    image_path     = Column(String, nullable=True)
    status         = Column(String, default="pending")
    admin_note     = Column(Text, nullable=True)
    submitted_at   = Column(DateTime(timezone=True), server_default=func.now())


class MarketListing(Base):
    __tablename__ = "market_listings"

    id               = Column(Integer, primary_key=True, index=True)
    farmer_id        = Column(Integer, ForeignKey("farmers.id"), nullable=False)
    crop_cycle_id    = Column(Integer, ForeignKey("crop_cycles.id"), nullable=True)
    crop_name        = Column(String, nullable=False)
    variety          = Column(String, nullable=True)
    quantity         = Column(Float, nullable=False)
    unit             = Column(String, default="Quintal")  # Kg, Quintal, Tonne
    price_per_unit   = Column(Float, nullable=False)
    harvest_date     = Column(String, nullable=True)
    description      = Column(Text, nullable=True)
    photo_url        = Column(String, nullable=True)
    contact_phone    = Column(String, nullable=False)
    delivery_options = Column(String, default="Farm Pickup / Local Delivery")
    status           = Column(String, default="available")  # available, sold, delisted
    created_at       = Column(DateTime(timezone=True), server_default=func.now())


class MarketOrder(Base):
    __tablename__ = "market_orders"

    id          = Column(Integer, primary_key=True, index=True)
    order_code  = Column(String, unique=True, nullable=False, index=True)
    buyer_name  = Column(String, nullable=False)
    buyer_phone = Column(String, nullable=True)
    buyer_hub   = Column(String, nullable=True)
    items_json  = Column(Text, nullable=False)
    total       = Column(Float, nullable=False)
    status      = Column(String, default="confirmed")
    created_at  = Column(DateTime(timezone=True), server_default=func.now())

