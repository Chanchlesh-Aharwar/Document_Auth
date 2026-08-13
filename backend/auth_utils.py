from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
import os
import random
import string
import secrets
import hashlib

SECRET_KEY = os.getenv("SECRET_KEY", "supersecretkey")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24
ACTIVATION_TOKEN_EXPIRE_DAYS = 7

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

otp_store = {}

def generate_otp():
    return ''.join(random.choices(string.digits, k=6))

def store_otp(email, otp, expiry_minutes=10):
    otp_store[email] = {"otp": otp, "expiry": datetime.utcnow() + timedelta(minutes=expiry_minutes), "used": False}

def verify_otp(email, otp):
    record = otp_store.get(email)
    if not record or record["used"] or datetime.utcnow() > record["expiry"] or record["otp"] != otp:
        return False
    record["used"] = True
    return True

def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def generate_activation_token() -> str:
    """Generate a cryptographically secure, unique activation token."""
    return secrets.token_urlsafe(48)

def hash_activation_token(token: str) -> str:
    """Hash the raw activation token. Only the hash is stored in the DB."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def get_current_user(token: str = Depends(oauth2_scheme)):
    from backend.database import SessionLocal, User, Role
    from sqlalchemy.orm import joinedload
    credentials_exception = HTTPException(status_code=401, detail="Could not validate credentials")
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    db = SessionLocal()
    user = db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    db.close()
    if not user:
        raise credentials_exception
    return user
