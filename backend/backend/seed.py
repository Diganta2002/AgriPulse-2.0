"""
Seeds a default demo user for each role (farmer, admin, buyer).
Idempotent — safe to run on every startup.
"""
from sqlalchemy import text, or_
from sqlalchemy.orm import Session
from backend.database import SessionLocal
from backend.db_models import (
    Farmer, Admin, Buyer, FarmParcel, CropCycle, CropTimelineLog, MarketListing, Claim
)
from backend.routes.auth import hash_password


DEMO_FARMER = {
    "name": "Demo Farmer",
    "phone": "9999999999",
    "password": "farmer123",
    "aadhar": "999999999999",
    "village": "Demo Village",
    "district": "Demo District",
    "state": "Demo State",
    "land_area": 2.5,
}

DEMO_ADMIN = {
    "admin_id": "AGRI-ADM-01",
    "name": "Demo Admin (Officer)",
    "phone": "9999999998",
    "password": "admin123",
}

DEMO_BUYER = {
    "name": "Demo Buyer",
    "phone": "9999999997",
    "email": "buyer@demo.com",
    "password": "buyer123",
    "address": "Demo Address",
}


def seed_defaults() -> None:
    db: Session = SessionLocal()
    try:
        # Safe in-place migration for admin_id column if table already exists
        try:
            db.execute(text("ALTER TABLE admins ADD COLUMN IF NOT EXISTS admin_id VARCHAR;"))
            db.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_admins_admin_id ON admins (admin_id);"))
            db.commit()
        except Exception:
            db.rollback()

        # Farmer
        farmer = db.query(Farmer).filter(or_(Farmer.phone == DEMO_FARMER["phone"], Farmer.aadhar == DEMO_FARMER["aadhar"])).first()
        is_new_farmer = False
        if not farmer:
            is_new_farmer = True
            farmer = Farmer(
                name=DEMO_FARMER["name"],
                phone=DEMO_FARMER["phone"],
                password=hash_password(DEMO_FARMER["password"]),
                aadhar=DEMO_FARMER["aadhar"],
                village=DEMO_FARMER["village"],
                district=DEMO_FARMER["district"],
                state=DEMO_FARMER["state"],
                land_area=DEMO_FARMER["land_area"],
                is_verified="verified",
            )
            db.add(farmer)
            db.commit()
            db.refresh(farmer)

        # Admin (strictly identified by admin_id)
        admin = db.query(Admin).filter(or_(Admin.admin_id == DEMO_ADMIN["admin_id"], Admin.phone == DEMO_ADMIN["phone"])).first()
        if not admin:
            db.add(Admin(
                admin_id=DEMO_ADMIN["admin_id"],
                name=DEMO_ADMIN["name"],
                phone=DEMO_ADMIN["phone"],
                password=hash_password(DEMO_ADMIN["password"]),
            ))
            db.commit()
        else:
            if not admin.admin_id:
                admin.admin_id = DEMO_ADMIN["admin_id"]
                db.commit()

        # Buyer (strictly identified by mobile phone)
        buyer = db.query(Buyer).filter(or_(Buyer.phone == DEMO_BUYER["phone"], Buyer.email == DEMO_BUYER["email"])).first()
        if not buyer:
            db.add(Buyer(
                name=DEMO_BUYER["name"],
                phone=DEMO_BUYER["phone"],
                email=DEMO_BUYER["email"],
                password=hash_password(DEMO_BUYER["password"]),
                address=DEMO_BUYER["address"],
            ))
            db.commit()

        # Seed Farm Parcel if none exists
        parcel = db.query(FarmParcel).filter(FarmParcel.farmer_id == farmer.id).first()
        if not parcel:
            parcel = FarmParcel(
                farmer_id=farmer.id,
                farm_name="Rampur Green Acre",
                survey_number="DAG-304/Khatian-12",
                area_acres=2.5,
                latitude=25.6110,
                longitude=85.1440,
                village="Rampur",
                district="Patna",
                state="Bihar",
                document_url="/uploads/documents/deed_rampur_patta.png",
                document_hash="SHA256_88c4b12e690a7d5f",
                status="pending",
                admin_notes="Pending official revenue boundary inspection"
            )
            db.add(parcel)
            db.commit()
            db.refresh(parcel)

        # Seed Crop Cycle only on initial bootstrap of a new farmer
        cycle = db.query(CropCycle).filter(CropCycle.farmer_id == farmer.id).first()
        if is_new_farmer and not cycle:
            cycle = CropCycle(
                farmer_id=farmer.id,
                farm_id=parcel.id if parcel else None,
                crop_name="Wheat (HD-2967)",
                variety="Sharbati Gold",
                sowing_date="2026-08-15",
                expected_harvest_date="2026-12-10",
                area_sown=2.5,
                season="Rabi 2026",
                status="active"
            )
            db.add(cycle)
            db.commit()
            db.refresh(cycle)

            # Seed Periodic Timeline Logs
            log1 = CropTimelineLog(
                crop_cycle_id=cycle.id,
                week_number=0,
                growth_stage="Day 1 - Sowing",
                photo_url="/uploads/crops/sowing_sample.jpg",
                photo_hash="SHA256_9b78a2d1f4e3c2b1",
                latitude=25.6110,
                longitude=85.1440,
                health_status="healthy",
                notes="Certified HD-2967 seeds sown with organic compost. Seed bed moisture optimum."
            )
            log2 = CropTimelineLog(
                crop_cycle_id=cycle.id,
                week_number=3,
                growth_stage="Day 21 - Vegetative",
                photo_url="/uploads/crops/vegetative_sample.jpg",
                photo_hash="SHA256_4c3b2a1f0e9d8c7b",
                latitude=25.6112,
                longitude=85.1441,
                health_status="healthy",
                notes="Tillering stage reached. First irrigation applied. No pest or yellow rust detected."
            )
            db.add_all([log1, log2])
            db.commit()

        # Seed Market Listing if none exists
        listing = db.query(MarketListing).filter(MarketListing.farmer_id == farmer.id).first()
        if not listing:
            listing = MarketListing(
                farmer_id=farmer.id,
                crop_cycle_id=cycle.id if cycle else None,
                crop_name="HD-2967 Sharbati Wheat",
                variety="Grade A Certified Organic",
                quantity=25.0,
                unit="Quintal",
                price_per_unit=2450.0,
                harvest_date="2026-12-10",
                description="Naturally cultivated high-protein wheat with complete photographic cultivation passport from Day 1.",
                photo_url="/uploads/marketplace/market_sample.jpg",
                contact_phone="9999999999",
                delivery_options="Ex-Farm gate or Patna Mandi pickup with quality certificate"
            )
            db.add(listing)

        # Seed Claim if none exists
        claim = db.query(Claim).filter(Claim.farmer_id == farmer.id).first()
        if not claim:
            claim = Claim(
                farmer_id=farmer.id,
                crop_cycle_id=cycle.id if cycle else None,
                damage_type="Excessive Rainfall / Inundation",
                estimated_loss=45000.0,
                affected_area=1.8,
                date_of_damage="2026-09-28",
                description="Continuous unseasonal downpour caused severe waterlogging in plot sector B.",
                latitude=25.6110,
                longitude=85.1440,
                image_hash="SHA256_d1e2f3a4b5c67890",
                image_path="/uploads/crops/vegetative_sample.jpg",
                status="pending",
                admin_note="Under assessment with cultivation timeline comparison"
            )
            db.add(claim)

        db.commit()
        print("[seed] Demo users & agricultural records ready (farmer/admin/buyer/parcels/cycles/listings/claims).")
    except Exception as e:
        db.rollback()
        print(f"[seed] Failed to seed demo users: {e}")
    finally:
        db.close()
