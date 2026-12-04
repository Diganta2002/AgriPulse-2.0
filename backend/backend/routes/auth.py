import os
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_
from backend.database import get_db
from backend.db_models import Farmer, Admin, Buyer
from backend.schemas import (
    FarmerRegister,
    FarmerLogin,
    AdminLogin,
    BuyerRegister,
    BuyerLogin,
    TokenResponse,
    FarmerForgotPassword,
    AdminForgotPassword,
    BuyerForgotPassword,
)
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from jose import jwt
from datetime import datetime, timedelta, timezone

router = APIRouter(prefix="/auth", tags=["Authentication"])

SECRET_KEY = os.environ.get("JWT_SECRET", "agripulse-secret-key-2024")
ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

ph = PasswordHasher()


def hash_password(password: str) -> str:
    return ph.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return ph.verify(hashed, plain)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def create_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


# ═══════════════════════════════════════════════════════
# FARMER
# ═══════════════════════════════════════════════════════
@router.post("/farmer/register")
def farmer_register(data: FarmerRegister, db: Session = Depends(get_db)):
    if db.query(Farmer).filter(Farmer.phone == data.phone).first():
        raise HTTPException(status_code=400, detail="Phone number already registered")
    if db.query(Farmer).filter(Farmer.aadhar == data.aadhar).first():
        raise HTTPException(status_code=400, detail="Aadhar number already registered")

    new_farmer = Farmer(
        name=data.name,
        phone=data.phone,
        password=hash_password(data.password),
        aadhar=data.aadhar,
        village=data.village,
        district=data.district,
        state=data.state,
        land_area=data.land_area,
    )
    db.add(new_farmer)
    db.commit()
    db.refresh(new_farmer)

    return {
        "message": "Farmer registered successfully",
        "farmer_id": new_farmer.id,
        "name": new_farmer.name,
    }


@router.post("/farmer/login", response_model=TokenResponse)
def farmer_login(data: FarmerLogin, db: Session = Depends(get_db)):
    raw_ident = (data.identifier or data.phone or "").strip()
    ident = raw_ident.replace(" ", "").replace("-", "")
    if not ident:
        raise HTTPException(status_code=400, detail="Please provide Aadhaar or Phone number")

    farmer = (
        db.query(Farmer)
        .filter(or_(Farmer.phone == ident, Farmer.aadhar == ident))
        .first()
    )
    if not farmer:
        raise HTTPException(status_code=401, detail="Aadhaar / Mobile not registered")
    if not verify_password(data.password, farmer.password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    token = create_token({"sub": str(farmer.id), "name": farmer.name, "role": "farmer"})
    return {"access_token": token, "token_type": "bearer", "role": "farmer", "name": farmer.name, "id": farmer.id}


# ═══════════════════════════════════════════════════════
# ADMIN (Strictly Admin ID)
# ═══════════════════════════════════════════════════════
@router.post("/admin/login", response_model=TokenResponse)
def admin_login(data: AdminLogin, db: Session = Depends(get_db)):
    ident = (data.admin_id or data.phone or "").strip()
    if not ident:
        raise HTTPException(status_code=400, detail="Please enter your Admin ID")

    admin = (
        db.query(Admin)
        .filter(or_(Admin.admin_id == ident, Admin.admin_id.ilike(ident), Admin.phone == ident))
        .first()
    )
    if not admin:
        raise HTTPException(status_code=401, detail="Admin ID not recognized")
    if not verify_password(data.password, admin.password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    token = create_token({"sub": str(admin.id), "name": admin.name, "role": "admin"})
    return {"access_token": token, "token_type": "bearer", "role": "admin", "name": admin.name, "id": admin.id}


# ═══════════════════════════════════════════════════════
# BUYER (Marketplace - Mobile Number)
# ═══════════════════════════════════════════════════════
@router.post("/buyer/register")
def buyer_register(data: BuyerRegister, db: Session = Depends(get_db)):
    phone = data.phone.strip().replace(" ", "").replace("-", "")
    if db.query(Buyer).filter(Buyer.phone == phone).first():
        raise HTTPException(status_code=400, detail="Mobile number already registered")
    if data.email and db.query(Buyer).filter(Buyer.email == data.email.strip().lower()).first():
        raise HTTPException(status_code=400, detail="Email already registered")

    new_buyer = Buyer(
        name=data.name,
        phone=phone,
        email=data.email.lower().strip() if data.email else None,
        password=hash_password(data.password),
        address=data.address,
    )
    db.add(new_buyer)
    db.commit()
    db.refresh(new_buyer)

    return {
        "message": "Buyer registered successfully",
        "buyer_id": new_buyer.id,
        "name": new_buyer.name,
    }


@router.post("/buyer/login", response_model=TokenResponse)
def buyer_login(data: BuyerLogin, db: Session = Depends(get_db)):
    raw_ident = (data.phone or data.identifier or "").strip()
    ident = raw_ident.replace(" ", "").replace("-", "")
    if not ident:
        raise HTTPException(status_code=400, detail="Please enter your mobile number")

    buyer = (
        db.query(Buyer)
        .filter(or_(Buyer.phone == ident, Buyer.email == raw_ident.lower()))
        .first()
    )
    if not buyer:
        raise HTTPException(status_code=401, detail="No buyer account found with this mobile number")
    if not verify_password(data.password, buyer.password):
        raise HTTPException(status_code=401, detail="Incorrect password")

    token = create_token({"sub": str(buyer.id), "name": buyer.name, "role": "buyer"})
    return {"access_token": token, "token_type": "bearer", "role": "buyer", "name": buyer.name, "id": buyer.id}


# ═══════════════════════════════════════════════════════
# FORGOT PASSWORD  (identity-verification based reset)
# ═══════════════════════════════════════════════════════
def _validate_new_password(pwd: str):
    if len(pwd) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")


@router.post("/farmer/forgot-password")
def farmer_forgot_password(data: FarmerForgotPassword, db: Session = Depends(get_db)):
    _validate_new_password(data.new_password)
    aadhar_ident = data.aadhar.strip().replace(" ", "").replace("-", "")
    farmer = db.query(Farmer).filter(Farmer.aadhar == aadhar_ident).first()
    if not farmer and data.phone:
        phone_ident = data.phone.strip().replace(" ", "").replace("-", "")
        farmer = db.query(Farmer).filter(Farmer.phone == phone_ident).first()
    if not farmer:
        raise HTTPException(status_code=401, detail="No farmer account found with this Aadhaar number")
    if data.phone and farmer.phone != data.phone.strip().replace(" ", "").replace("-", ""):
        raise HTTPException(status_code=401, detail="Phone and Aadhaar do not match our records")
    farmer.password = hash_password(data.new_password)
    db.commit()
    return {"message": "Password reset successful. Please log in with your new password."}


@router.post("/admin/forgot-password")
def admin_forgot_password(data: AdminForgotPassword, db: Session = Depends(get_db)):
    _validate_new_password(data.new_password)
    ident = data.admin_id.strip()
    admin = db.query(Admin).filter(or_(Admin.admin_id == ident, Admin.admin_id.ilike(ident))).first()
    if not admin or admin.name.strip().lower() != data.name.strip().lower():
        raise HTTPException(status_code=401, detail="Admin ID and Name do not match our records")
    admin.password = hash_password(data.new_password)
    db.commit()
    return {"message": "Password reset successful. Please log in with your new password."}


@router.post("/buyer/forgot-password")
def buyer_forgot_password(data: BuyerForgotPassword, db: Session = Depends(get_db)):
    _validate_new_password(data.new_password)
    phone = data.phone.strip().replace(" ", "").replace("-", "")
    buyer = db.query(Buyer).filter(Buyer.phone == phone).first()
    if not buyer:
        raise HTTPException(status_code=401, detail="Mobile number not found in buyer records")
    buyer.password = hash_password(data.new_password)
    db.commit()
    return {"message": "Password reset successful. Please log in with your new password."}
