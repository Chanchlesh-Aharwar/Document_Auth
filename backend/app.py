import sys
from dotenv import load_dotenv
from pathlib import Path
load_dotenv(Path(__file__).resolve().parent.parent / ".env")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi import FastAPI, UploadFile, File, HTTPException, Form, Query, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, HTMLResponse, RedirectResponse, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Depends
from fastapi.security import OAuth2PasswordRequestForm
from backend.database import SessionLocal, engine, Base
from backend.database import (
    User, Role, Department, Course, DocumentType, Document,
    StudentProfile, FacultyProfile, Approval, Notification, ActivityLog,
    course_departments
)
import shutil, uuid, os, urllib.request, json, csv, io, logging, traceback, time
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from jose import jwt, JWTError
from datetime import datetime, timedelta
import qrcode
from sqlalchemy import func
from reportlab.pdfgen import canvas
from pypdf import PdfReader, PdfWriter

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("app")

app = FastAPI()

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    from sqlalchemy import text
    try:
        with SessionLocal() as db:
            db.execute(text("ALTER TABLE approvals ADD COLUMN IF NOT EXISTS action VARCHAR NOT NULL DEFAULT ''"))
            db.execute(text("ALTER TABLE approvals ADD COLUMN IF NOT EXISTS comment TEXT"))
            db.execute(text("ALTER TABLE approvals ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW()"))
            db.execute(text("ALTER TABLE documents ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE"))
            db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS activation_token_hash VARCHAR"))
            db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS activation_expires_at TIMESTAMP"))
            db.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS activated_at TIMESTAMP"))
            db.execute(text("ALTER TABLE users ALTER COLUMN hashed_password DROP NOT NULL"))
            db.execute(text("ALTER TABLE student_profiles ADD COLUMN IF NOT EXISTS id VARCHAR"))
            db.execute(text("UPDATE student_profiles SET id = gen_random_uuid()::text WHERE id IS NULL OR id = ''"))
            db.execute(text("ALTER TABLE student_profiles DROP CONSTRAINT IF EXISTS student_profiles_pkey"))
            db.execute(text("ALTER TABLE student_profiles ALTER COLUMN user_id DROP NOT NULL"))
            db.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_student_profiles_user_id ON student_profiles(user_id)"))
            db.execute(text("ALTER TABLE student_profiles ADD CONSTRAINT student_profiles_pkey PRIMARY KEY (id)"))
            db.commit()
    except Exception as e:
        logger.warning(f"Migration warning: {e}")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
UPLOAD_FOLDER = os.path.join(BASE_DIR, "documents")
OUTPUT_FOLDER = os.path.join(BASE_DIR, "output")
REACT_DIST = os.path.join(PROJECT_ROOT, "frontend", "dist")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

SENDGRID_API_KEY = os.getenv("SENDGRID_API_KEY")
SENDGRID_FROM = os.getenv("SENDGRID_FROM")
DOCUMENT_EXPIRY_DAYS = int(os.getenv("DOCUMENT_EXPIRY_DAYS", "365"))
VERIFICATION_BASE_URL = os.getenv("VERIFICATION_BASE_URL", "http://localhost:3000").rstrip("/")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")
SYSTEM_NAME = os.getenv("SYSTEM_NAME", "Academicia Document System")

from backend.email_service import send_email as email_send

def send_email(to_email, subject, body, html=None):
    return email_send(to_email, subject, body, html)

def build_activation_email(profile_type, full_name, identifier_label, identifier_value, email, activation_token):
    """Build the plain + HTML activation email body. No password is ever included."""
    activation_link = f"{FRONTEND_URL}/activate/{activation_token}"
    expires_at = (datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS)).strftime("%B %d, %Y")
    subject = f"Activate your {SYSTEM_NAME} account"
    plain = (
        f"Dear {full_name},\n\n"
        f"Your {profile_type} account has been created on {SYSTEM_NAME}.\n\n"
        f"{identifier_label}: {identifier_value}\n"
        f"Account email: {email or 'N/A'}\n\n"
        f"To complete your registration and set your password, click the link below:\n\n"
        f"{activation_link}\n\n"
        f"This activation link is valid for {ACTIVATION_TOKEN_EXPIRE_DAYS} days (until {expires_at}).\n"
        f"If you did not request this account, please ignore this email.\n\n"
        f"Regards,\n{SYSTEM_NAME}"
    )
    html = (
        "<div style=\"font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;border:1px solid #e5e7eb;"
        "border-radius:12px;overflow:hidden;\">"
        "<div style=\"background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:20px;color:#fff;\">"
        f"<h2 style=\"margin:0;\">{SYSTEM_NAME}</h2></div>"
        f"<div style=\"padding:24px;color:#111827;\">"
        f"<p>Dear <strong>{full_name}</strong>,</p>"
        f"<p>Your <strong>{profile_type}</strong> account has been created.</p>"
        f"<table style=\"font-size:14px;margin:16px 0;\">"
        f"<tr><td style=\"padding:4px 12px 4px 0;color:#6b7280;\">{identifier_label}:</td>"
        f"<td style=\"padding:4px 0;\"><strong>{identifier_value}</strong></td></tr>"
        f"<tr><td style=\"padding:4px 12px 4px 0;color:#6b7280;\">Account email:</td>"
        f"<td style=\"padding:4px 0;\">{email or 'N/A'}</td></tr></table>"
        f"<p>To activate your account and set your password, click the button below:</p>"
        f"<a href=\"{activation_link}\" style=\"display:inline-block;margin:8px 0;padding:12px 28px;color:#fff;"
        f"background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);border-radius:8px;text-decoration:none;"
        f"font-weight:bold;\">Activate My Account</a>"
        f"<p style=\"font-size:13px;color:#6b7280;\">Or open this link in your browser:<br>"
        f"<a href=\"{activation_link}\">{activation_link}</a></p>"
        f"<p style=\"font-size:13px;color:#6b7280;\">This link is valid for {ACTIVATION_TOKEN_EXPIRE_DAYS} days "
        f"(until {expires_at}). If you did not request this account, please ignore this email.</p>"
        "</div></div>"
    )
    return subject, plain, html

from backend.auth_utils import (
    hash_password, verify_password, create_access_token, get_current_user,
    SECRET_KEY, ALGORITHM, generate_otp, store_otp, verify_otp,
    generate_activation_token, hash_activation_token, ACTIVATION_TOKEN_EXPIRE_DAYS
)

FACULTY_ROLES = {"assistant_professor", "professor", "hod", "dean", "director"}

def normalize_role(role_name):
    return "faculty" if role_name in FACULTY_ROLES else role_name

def get_admin(user=Depends(get_current_user)):
    if user.role.name not in ("admin", "director", "dean"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

def log_activity(user_id, action, description=None, document_id=None, ip=None):
    try:
        db = SessionLocal()
        db.add(ActivityLog(id=str(uuid.uuid4()), user_id=user_id, action=action,
                           description=description, document_id=document_id, ip_address=ip))
        db.commit()
        db.close()
    except Exception as e:
        logger.error(f"log_activity failed: {e}")

def create_notification(user_id, title, message, type="info", document_id=None):
    try:
        db = SessionLocal()
        db.add(Notification(id=str(uuid.uuid4()), user_id=user_id, title=title,
                            message=message, type=type, document_id=document_id))
        db.commit()
        db.close()
    except Exception as e:
        logger.error(f"create_notification failed: {e}")

def notify_email(user_id, subject, body):
    try:
        db = SessionLocal()
        user = db.query(User).filter(User.id == user_id).first()
        db.close()
        if user and user.email:
            send_email(user.email, subject, body)
    except Exception as e:
        logger.error(f"notify_email failed for user {user_id}: {e}")

# ─── Static / SPA ───
app.mount("/files", StaticFiles(directory=UPLOAD_FOLDER), name="documents")
app.mount("/output", StaticFiles(directory=OUTPUT_FOLDER), name="output")

@app.get("/")
@app.get("/login")
@app.get("/register")
@app.get("/forgot-password")
@app.get("/dashboard")
@app.get("/student/{path:path}")
@app.get("/faculty/{path:path}")
@app.get("/admin/{path:path}")
@app.get("/activate/{path:path}")
@app.get("/viewer/{doc_id}")
async def spa_fallback():
    dist_index = os.path.join(REACT_DIST, "index.html")
    if os.path.isfile(dist_index):
        return FileResponse(dist_index)
    return JSONResponse(content={"message": "Backend running", "docs": "http://localhost:3000"}, status_code=200)

@app.get("/verify/{verification_id}")
async def verify_spa_fallback(verification_id: str):
    dist_index = os.path.join(REACT_DIST, "index.html")
    if os.path.isfile(dist_index):
        return FileResponse(dist_index)
    frontend_url = VERIFICATION_BASE_URL
    return RedirectResponse(url=f"{frontend_url}/verify/{verification_id}")

# ─── AUTH ───
@app.post("/api/auth/login")
def login(identifier: str = Form(...), password: str = Form(...)):
    db = SessionLocal()
    user = None
    role_name = None

    if "@" in identifier:
        user = db.query(User).filter(User.email == identifier).first()
    else:
        student = db.query(StudentProfile).filter(StudentProfile.enrollment_number == identifier).first()
        if student:
            user = student.user
            role_name = "student"
        else:
            faculty = db.query(FacultyProfile).filter(FacultyProfile.employee_id == identifier).first()
            if faculty:
                user = faculty.user
                role_name = faculty.designation

    if not user:
        db.close()
        raise HTTPException(status_code=401, detail="Invalid credentials")
    status = (user.status or "PENDING").upper()
    # Login status validation applies to Student/Faculty only; Admin login is unchanged.
    if user.role.name != "admin":
        if status == "PENDING":
            db.close()
            raise HTTPException(status_code=403, detail="Your account has not been activated yet. Please check your email and activate your account.")
        if status in ("DISABLED", "INACTIVE"):
            db.close()
            raise HTTPException(status_code=403, detail="Your account is currently disabled. Please contact the college administration.")
    if not user.hashed_password or not verify_password(password, user.hashed_password):
        db.close()
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user.last_login = datetime.utcnow()
    db.commit()
    log_activity(user.id, "LOGIN", "User logged in", ip=os.getenv("REMOTE_ADDR"))

    profile = None
    student = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    if student:
        profile = {"full_name": student.full_name, "enrollment_number": student.enrollment_number,
                   "department": student.department.name if student.department else None,
                   "course": student.course.name if student.course else None,
                   "semester": student.semester}
    elif faculty:
        profile = {"full_name": faculty.full_name, "employee_id": faculty.employee_id,
                   "department": faculty.department.name if faculty.department else None,
                   "designation": faculty.designation}

    display_role = normalize_role(user.role.name)
    token = create_access_token(data={"sub": user.id, "role": display_role})
    db.close()
    return {
        "access_token": token, "token_type": "bearer",
        "user": {"id": user.id, "email": user.email, "role": display_role, "profile": profile}
    }

@app.post("/api/auth/register")
def register(password: str = Form(...), email: str = Form(""), role: str = Form(...),
             full_name: str = Form(...), department_id: str = Form(None),
             enrollment_number: str = Form("")):
    db = SessionLocal()
    role_obj = db.query(Role).filter(Role.name == role).first()
    if not role_obj:
        db.close()
        raise HTTPException(status_code=400, detail="Invalid role")

    if email and db.query(User).filter(User.email == email).first():
        db.close()
        raise HTTPException(status_code=400, detail="Email already in use")

    if role == "student":
        sp = db.query(StudentProfile).filter(StudentProfile.enrollment_number == enrollment_number).first()
        if not sp:
            db.close()
            raise HTTPException(status_code=404, detail="Enrollment number not found. Please contact the college administration.")
        if sp.user_id:
            db.close()
            raise HTTPException(status_code=400, detail="Student account already exists. Please login.")
        user = User(id=str(uuid.uuid4()), role_id=role_obj.id,
                    hashed_password=hash_password(password), email=email or None, status="active")
        db.add(user)
        sp.user_id = user.id
        db.add(sp)
        db.commit()
        db.close()
        return {"message": "User registered successfully", "linked": True}

    user = User(id=str(uuid.uuid4()), role_id=role_obj.id,
                hashed_password=hash_password(password), email=email or None, status="active")
    db.add(user)

    if role in ("assistant_professor", "professor", "hod"):
        dept_id = department_id or db.query(Department).first().id
        emp_id = f"EMP{datetime.utcnow().year}{uuid.uuid4().hex[:6].upper()}"
        fp = FacultyProfile(user_id=user.id, employee_id=emp_id, full_name=full_name,
                            department_id=dept_id, designation=role)
        db.add(fp)

    db.commit()
    db.close()
    return {"message": "User registered successfully"}

@app.post("/api/auth/activate")
def activate_account(token: str = Form(...), password: str = Form(...)):
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
    token_hash = hash_activation_token(token)
    db = SessionLocal()
    user = db.query(User).filter(User.activation_token_hash == token_hash).first()
    if not user:
        db.close()
        raise HTTPException(status_code=400, detail="Invalid or expired activation token")
    if user.status and user.status.upper() == "ACTIVE":
        db.close()
        raise HTTPException(status_code=400, detail="Account is already activated")
    if not user.activation_expires_at or datetime.utcnow() > user.activation_expires_at:
        db.close()
        raise HTTPException(status_code=400, detail="Activation token has expired")
    user.hashed_password = hash_password(password)
    user.status = "ACTIVE"
    user.activated_at = datetime.utcnow()
    user.activation_token_hash = None
    user.activation_expires_at = None
    db.commit()
    db.close()
    return {"message": "Account activated successfully. You can now login."}

@app.post("/api/auth/validate-activation")
def validate_activation(token: str = Form(...)):
    """Validate an activation token WITHOUT activating. Used by the activation page
    to decide whether to show the password form. Never returns token/hash data."""
    token_hash = hash_activation_token(token)
    db = SessionLocal()
    user = db.query(User).filter(User.activation_token_hash == token_hash).first()
    if not user:
        db.close()
        raise HTTPException(status_code=400, detail="Invalid or expired activation token")
    if user.status and user.status.upper() == "ACTIVE":
        db.close()
        raise HTTPException(status_code=400, detail="This account has already been activated. Please sign in.")
    if not user.activation_expires_at or datetime.utcnow() > user.activation_expires_at:
        db.close()
        raise HTTPException(status_code=400, detail="This activation link has expired. Please request a new one.")
    student = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    name = (student.full_name if student else None) or (faculty.full_name if faculty else None)
    role = "student" if student else "faculty"
    db.close()
    return {"valid": True, "role": role, "full_name": name or ""}

@app.post("/api/auth/resend-activation")
def self_resend_activation(identifier: str = Form(...)):
    """Self-service resend: user provides their email/enrollment/employee id.
    Only sends a new link if the account is still PENDING."""
    db = SessionLocal()
    user = None
    if "@" in identifier:
        user = db.query(User).filter(User.email == identifier).first()
    if not user:
        sp = db.query(StudentProfile).filter(StudentProfile.enrollment_number == identifier).first()
        if sp:
            user = sp.user
    if not user:
        fp = db.query(FacultyProfile).filter(FacultyProfile.employee_id == identifier).first()
        if fp:
            user = fp.user
    if not user:
        db.close()
        raise HTTPException(status_code=404, detail="No pending account found for that identifier.")
    if user.status and user.status.upper() == "ACTIVE":
        db.close()
        raise HTTPException(status_code=400, detail="This account has already been activated. Please sign in.")
    if not user.email:
        db.close()
        raise HTTPException(status_code=400, detail="No email is on file for this account. Contact the administration.")

    # Rate limit / cooldown (shared with admin resend)
    _now = time.time()
    _last = _resend_cooldown.get(user.id)
    if _last and _now - _last < RESEND_COOLDOWN_SECONDS:
        db.close()
        raise HTTPException(status_code=429, detail="Please wait a moment before requesting another activation email.")

    student = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    if student:
        profile_type, full_name, id_label, id_value = "student", student.full_name, "Enrollment Number", student.enrollment_number
    else:
        profile_type, full_name, id_label, id_value = "faculty", faculty.full_name, "Employee ID", faculty.employee_id

    activation_token = generate_activation_token()
    user.activation_token_hash = hash_activation_token(activation_token)
    user.activation_expires_at = datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS)
    user.status = "PENDING"
    db.commit()
    _resend_cooldown[user.id] = time.time()
    user_email = user.email
    db.close()

    subject, plain_body, html_body = build_activation_email(
        profile_type, full_name, id_label, id_value, user_email, activation_token)
    email_sent = False
    try:
        email_sent = send_email(user_email, subject, plain_body, html_body)
    except Exception as e:
        logger.error(f"Self-service resend failed for {user_email}: {e}", exc_info=True)
    if not email_sent:
        return {"message": "We could not send the activation email (email delivery is not configured). Please contact the administration.", "email_sent": False}
    return {"message": "A new activation link has been sent to your email address.", "email_sent": True}


# In-memory cooldown to prevent activation-email abuse (per account).
_resend_cooldown = {}
RESEND_COOLDOWN_SECONDS = 60

@app.post("/api/admin/resend-activation/{user_id}")
def resend_activation(user_id: str, _=Depends(get_admin)):
    # Rate limit / cooldown
    now = time.time()
    last = _resend_cooldown.get(user_id)
    if last and now - last < RESEND_COOLDOWN_SECONDS:
        raise HTTPException(status_code=429, detail="Please wait a moment before requesting another activation email.")

    db = SessionLocal()
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
    status = (user.status or "PENDING").upper()
    if status == "ACTIVE":
        db.close()
        raise HTTPException(status_code=400, detail="Account is already activated")
    if status in ("DISABLED", "INACTIVE"):
        db.close()
        raise HTTPException(status_code=400, detail="Only pending accounts can receive an activation email.")
    if not user.email:
        db.close()
        raise HTTPException(status_code=400, detail="This account has no email address on file. Update the email first.")

    student = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == user_id).first()
    if student:
        profile_type = "student"
        full_name = student.full_name
        identifier_label = "Enrollment Number"
        identifier_value = student.enrollment_number
    elif faculty:
        profile_type = "faculty"
        full_name = faculty.full_name
        identifier_label = "Employee ID"
        identifier_value = faculty.employee_id
    else:
        db.close()
        raise HTTPException(status_code=400, detail="Account profile not found")

    # Invalidate previous token, generate a new one, store hash + new expiry.
    activation_token = generate_activation_token()
    expires_at = datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS)
    user.activation_token_hash = hash_activation_token(activation_token)
    user.activation_expires_at = expires_at
    db.commit()
    user_email = user.email
    db.close()
    _resend_cooldown[user_id] = time.time()

    subject, plain_body, html_body = build_activation_email(
        profile_type, full_name, identifier_label, identifier_value, user_email, activation_token)
    email_sent = False
    try:
        email_sent = send_email(user_email, subject, plain_body, html_body)
    except Exception as e:
        logger.error(f"Resend activation email failed for {user_id}: {e}", exc_info=True)

    # Never expose the raw token to the Admin UI.
    if email_sent:
        return {"message": "Activation email sent successfully.", "email_sent": True}
    return {"message": "Activation email could not be sent (email delivery is not configured or failed). The account remains pending; try again shortly.", "email_sent": False}

@app.get("/api/auth/me")
def get_me(user: User = Depends(get_current_user)):
    db = SessionLocal()
    student = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    db.close()
    profile = None
    if student:
        profile = {"full_name": student.full_name, "enrollment_number": student.enrollment_number,
                   "department_id": student.department_id, "course_id": student.course_id,
                   "semester": student.semester, "section": student.section,
                   "mobile": student.mobile, "admission_year": student.admission_year}
    elif faculty:
        profile = {"full_name": faculty.full_name, "employee_id": faculty.employee_id,
                   "department_id": faculty.department_id, "designation": faculty.designation,
                   "qualification": faculty.qualification, "experience_years": faculty.experience_years}
    return {"id": user.id, "email": user.email, "role": normalize_role(user.role.name), "profile": profile}

# ─── DEPARTMENTS ───
@app.get("/api/departments")
def list_departments():
    db = SessionLocal()
    depts = db.query(Department).all()
    db.close()
    return [{"id": d.id, "name": d.name, "code": d.code} for d in depts]

@app.post("/api/departments")
def create_department(name: str = Form(...), code: str = Form(""), _=Depends(get_admin)):
    db = SessionLocal()
    if db.query(Department).filter(Department.name == name).first():
        db.close()
        raise HTTPException(status_code=400, detail="Department already exists")
    d = Department(id=str(uuid.uuid4()), name=name, code=code or None)
    db.add(d)
    db.commit()
    dept_id = d.id
    db.close()
    return {"message": "Department created", "id": dept_id}

@app.put("/api/departments/{dept_id}")
def update_department(dept_id: str, name: str = Form(...), code: str = Form(""), _=Depends(get_admin)):
    db = SessionLocal()
    d = db.query(Department).filter(Department.id == dept_id).first()
    if not d:
        db.close()
        raise HTTPException(status_code=404, detail="Department not found")
    dup = db.query(Department).filter(Department.name == name, Department.id != dept_id).first()
    if dup:
        db.close()
        raise HTTPException(status_code=400, detail="Department name already exists")
    d.name = name
    d.code = code or None
    db.commit()
    db.close()
    return {"message": "Department updated"}

@app.delete("/api/departments/{dept_id}")
def delete_department(dept_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    d = db.query(Department).filter(Department.id == dept_id).first()
    if not d:
        db.close()
        raise HTTPException(status_code=404)
    db.delete(d)
    db.commit()
    db.close()
    return {"message": "Department deleted"}

# ─── COURSES ───
@app.get("/api/courses")
def list_courses(department_id: str = None):
    db = SessionLocal()
    q = db.query(Course)
    if department_id:
        q = q.filter(Course.departments.any(Department.id == department_id))
    courses = q.all()
    result = []
    for c in courses:
        result.append({
            "id": c.id, "name": c.name, "code": c.code,
            "department_id": c.department_id,
            "duration_years": c.duration_years,
            "departments": [{"id": d.id, "name": d.name} for d in c.departments]
        })
    db.close()
    return result

@app.post("/api/courses")
def create_course(name: str = Form(...), code: str = Form(""),
                  department_ids: str = Form(""), duration_years: int = Form(4),
                  _=Depends(get_admin)):
    db = SessionLocal()
    c = Course(id=str(uuid.uuid4()), name=name, code=code or None,
               duration_years=duration_years)
    db.add(c)
    ids = [x.strip() for x in department_ids.split(",") if x.strip()] if department_ids else []
    if ids:
        c.department_id = ids[0]
        depts = db.query(Department).filter(Department.id.in_(ids)).all()
        c.departments = depts
    db.commit()
    course_id = c.id
    db.close()
    return {"message": "Course created", "id": course_id}

@app.put("/api/courses/{course_id}")
def update_course(course_id: str, name: str = Form(None), code: str = Form(None),
                  department_ids: str = Form(None), duration_years: int = Form(None),
                  _=Depends(get_admin)):
    db = SessionLocal()
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        db.close()
        raise HTTPException(status_code=404, detail="Course not found")
    if name: c.name = name
    if code is not None: c.code = code or None
    if duration_years: c.duration_years = duration_years
    if department_ids is not None:
        ids = [x.strip() for x in department_ids.split(",") if x.strip()]
        if ids:
            c.department_id = ids[0]
            c.departments = db.query(Department).filter(Department.id.in_(ids)).all()
        else:
            c.department_id = None
            c.departments = []
    db.commit()
    db.close()
    return {"message": "Course updated"}

@app.delete("/api/courses/{course_id}")
def delete_course(course_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        db.close()
        raise HTTPException(status_code=404, detail="Course not found")
    c.departments = []
    db.delete(c)
    db.commit()
    db.close()
    return {"message": "Course deleted"}

# ─── FACULTY (by department) ───
@app.post("/api/admin/faculty")
def create_faculty(full_name: str = Form(...), email: str = Form(""), employee_id: str = Form(...),
                   department_id: str = Form(...), designation: str = Form("assistant_professor"),
                   _=Depends(get_admin)):
    db = SessionLocal()
    if db.query(FacultyProfile).filter(FacultyProfile.employee_id == employee_id).first():
        db.close()
        raise HTTPException(status_code=400, detail="Employee ID already exists")
    if email:
        if "@" not in email or not email.split("@")[1]:
            db.close()
            raise HTTPException(status_code=400, detail="Invalid email address")
        if db.query(User).filter(User.email == email).first():
            db.close()
            raise HTTPException(status_code=400, detail="Email already in use")
    role = db.query(Role).filter(Role.name == designation).first()
    if not role:
        roles = db.query(Role).all()
        designation = "assistant_professor"
        role = db.query(Role).filter(Role.name == designation).first()
    activation_token = generate_activation_token()
    expires_at = datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS)
    uid = str(uuid.uuid4())
    user = User(id=uid, role_id=role.id, hashed_password=None,
                email=email or None, status="PENDING",
                activation_token_hash=hash_activation_token(activation_token),
                activation_expires_at=expires_at)
    db.add(user)
    fp = FacultyProfile(user_id=uid, employee_id=employee_id, full_name=full_name,
                        department_id=department_id, designation=designation)
    db.add(fp)
    db.commit()
    db.close()

    email_sent = False
    email_error = None
    if email:
        subject, plain_body, html_body = build_activation_email(
            "faculty", full_name, "Employee ID", employee_id, email, activation_token)
        try:
            email_sent = send_email(email, subject, plain_body, html_body)
            if not email_sent:
                email_error = "Account created but activation email could not be sent (SMTP not configured or failed)."
        except Exception as e:
            logger.error(f"Faculty activation email failed for {uid}: {e}", exc_info=True)
            email_error = "Account created but activation email could not be sent due to an internal error."
    else:
        email_error = "Account created but no email address was provided, so no activation email was sent."

    message = "Faculty created (account pending activation)"
    if email_error:
        message += f". {email_error} You can resend the activation email from the admin panel."
    return {
        "message": message,
        "user_id": uid,
        "email_sent": email_sent,
        "activation_token": activation_token,
        "activation_expires_at": expires_at.isoformat()
    }

@app.put("/api/admin/faculty/{user_id}")
def update_faculty(user_id: str, full_name: str = Form(None), email: str = Form(None),
                   employee_id: str = Form(None), department_id: str = Form(None),
                   designation: str = Form(None), _=Depends(get_admin)):
    db = SessionLocal()
    fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == user_id).first()
    if not fp:
        db.close()
        raise HTTPException(status_code=404, detail="Faculty not found")
    if full_name: fp.full_name = full_name
    if employee_id: fp.employee_id = employee_id
    if department_id: fp.department_id = department_id
    if designation: fp.designation = designation
    if email and fp.user: fp.user.email = email
    db.commit()
    db.close()
    return {"message": "Faculty updated"}

@app.delete("/api/admin/faculty/{user_id}")
def delete_faculty(user_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == user_id).first()
    if not fp:
        db.close()
        raise HTTPException(status_code=404)
    user = db.query(User).filter(User.id == user_id).first()
    db.delete(fp)
    if user:
        user.status = "DISABLED"
    db.commit()
    db.close()
    return {"message": "Faculty deleted"}

@app.post("/api/admin/students")
def create_student(full_name: str = Form(...), email: str = Form(""), enrollment_number: str = Form(...),
                   department_id: str = Form(...), course_id: str = Form(None),
                   semester: int = Form(1), section: str = Form(""), mobile: str = Form(""),
                   address: str = Form(""), admission_year: int = Form(None),
                   _=Depends(get_admin)):
    db = SessionLocal()
    if db.query(StudentProfile).filter(StudentProfile.enrollment_number == enrollment_number).first():
        db.close()
        raise HTTPException(status_code=400, detail="Enrollment number already exists")
    if email:
        if "@" not in email or not email.split("@")[1]:
            db.close()
            raise HTTPException(status_code=400, detail="Invalid email address")
        if db.query(User).filter(User.email == email).first():
            db.close()
            raise HTTPException(status_code=400, detail="Email already in use")
    role = db.query(Role).filter(Role.name == "student").first()
    activation_token = generate_activation_token()
    expires_at = datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS)
    uid = str(uuid.uuid4())
    user = User(id=uid, role_id=role.id, hashed_password=None,
                email=email or None, status="PENDING",
                activation_token_hash=hash_activation_token(activation_token),
                activation_expires_at=expires_at)
    db.add(user)
    if not course_id:
        course = db.query(Course).join(course_departments).filter(course_departments.c.department_id == department_id).first()
        course_id = course.id if course else None
    sp = StudentProfile(id=str(uuid.uuid4()), user_id=uid, enrollment_number=enrollment_number, full_name=full_name,
                        department_id=department_id, course_id=course_id, semester=semester,
                        section=section or None, mobile=mobile or None, address=address or None,
                        admission_year=admission_year or datetime.utcnow().year)
    db.add(sp)
    db.commit()
    db.close()

    email_sent = False
    email_error = None
    if email:
        subject, plain_body, html_body = build_activation_email(
            "student", full_name, "Enrollment Number", enrollment_number, email, activation_token)
        try:
            email_sent = send_email(email, subject, plain_body, html_body)
            if not email_sent:
                email_error = "Account created but activation email could not be sent (SMTP not configured or failed)."
        except Exception as e:
            logger.error(f"Student activation email failed for {uid}: {e}", exc_info=True)
            email_error = "Account created but activation email could not be sent due to an internal error."
    else:
        email_error = "Account created but no email address was provided, so no activation email was sent."

    message = "Student created (account pending activation)"
    if email_error:
        message += f". {email_error} You can resend the activation email from the admin panel."
    return {
        "message": message,
        "user_id": uid,
        "email_sent": email_sent,
        "activation_token": activation_token,
        "activation_expires_at": expires_at.isoformat()
    }

@app.get("/api/faculty")
def list_faculty(department_id: str = None):
    db = SessionLocal()
    q = db.query(FacultyProfile).join(User).filter(func.upper(User.status).in_(("ACTIVE", "PENDING")))
    if department_id:
        q = q.filter(FacultyProfile.department_id == department_id)
    faculty = q.all()
    result = []
    for f in faculty:
        dept_name = f.department.name if f.department else None
        result.append({
            "id": f.user_id, "user_id": f.user_id, "full_name": f.full_name, "employee_id": f.employee_id,
            "designation": f.designation, "department_id": f.department_id,
            "department_name": dept_name, "email": f.user.email if f.user else None,
            "status": (f.user.status or "PENDING") if f.user else "PENDING",
            "activation_status": "ACTIVATED" if (f.user and f.user.activated_at) else "PENDING"
        })
    db.close()
    return result

# ─── STUDENTS ───
@app.get("/api/students")
def list_students(search: str = "", page: int = 1, per_page: int = 20, _=Depends(get_admin)):
    db = SessionLocal()
    q = db.query(StudentProfile).join(User).filter(func.upper(User.status).in_(("ACTIVE", "PENDING")))
    if search:
        q = q.filter(StudentProfile.full_name.ilike(f"%{search}%") |
                     StudentProfile.enrollment_number.ilike(f"%{search}%"))
    total = q.count()
    students = q.offset((page - 1) * per_page).limit(per_page).all()
    result = []
    for s in students:
        result.append({
            "id": s.user_id, "user_id": s.user_id, "full_name": s.full_name, "enrollment_number": s.enrollment_number,
            "department": s.department.name if s.department else None,
            "department_id": s.department_id,
            "department_name": s.department.name if s.department else None,
            "course": s.course.name if s.course else None,
            "course_id": s.course_id,
            "semester": s.semester, "section": s.section, "mobile": s.mobile,
            "address": s.address, "admission_year": s.admission_year,
            "email": s.user.email if s.user else None,
            "status": (s.user.status or "PENDING") if s.user else "PENDING",
            "activation_status": "ACTIVATED" if (s.user and s.user.activated_at) else "PENDING"
        })
    db.close()
    return {"items": result, "total": total, "page": page, "per_page": per_page}

@app.post("/api/students/bulk-import")
def bulk_import_students(file: UploadFile = File(...), _=Depends(get_admin)):
    raw = file.file.read()
    content = raw.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(content))
    db = SessionLocal()
    student_role = db.query(Role).filter(Role.name == "student").first()
    count = 0
    errors = []
    for i, row in enumerate(reader, start=1):
        full_name = row.get("name") or row.get("full_name", "")
        if not full_name:
            errors.append(f"Row {i}: missing 'name'")
            continue
        dept_name = row.get("department", "")
        if not dept_name:
            errors.append(f"Row {i}: missing 'department'")
            continue
        course_name = row.get("course", "")
        if not course_name:
            errors.append(f"Row {i}: missing 'course'")
            continue
        enrollment = row.get("enrollment_number") or row.get("enrollment number", "")
        semester = row.get("semester", "1")
        email = row.get("email") or None

        dept = db.query(Department).filter(Department.name == dept_name).first()
        if not dept:
            errors.append(f"Row {i}: department '{dept_name}' not found")
            continue
        course = db.query(Course).filter(Course.name == course_name).first()
        if not course:
            errors.append(f"Row {i}: course '{course_name}' not found")
            continue
        enroll_val = enrollment or f"ENR{uuid.uuid4().hex[:8].upper()}"
        if db.query(StudentProfile).filter(StudentProfile.enrollment_number == enroll_val).first():
            errors.append(f"Row {i}: enrollment number '{enroll_val}' already exists")
            continue
        if email and db.query(User).filter(User.email == email).first():
            errors.append(f"Row {i}: email '{email}' already in use")
            continue
        activation_token = generate_activation_token()
        user = User(id=str(uuid.uuid4()), role_id=student_role.id,
                    hashed_password=None,
                    email=email, status="PENDING",
                    activation_token_hash=hash_activation_token(activation_token),
                    activation_expires_at=datetime.utcnow() + timedelta(days=ACTIVATION_TOKEN_EXPIRE_DAYS))
        db.add(user)
        sp = StudentProfile(
            id=str(uuid.uuid4()), user_id=user.id, enrollment_number=enroll_val,
            full_name=full_name,
            department_id=dept.id,
            course_id=course.id,
            semester=int(semester), admission_year=datetime.utcnow().year
        )
        db.add(sp)
        count += 1
    db.commit()
    db.close()
    msg = f"{count} students imported"
    if errors:
        msg += f". Errors: {'; '.join(errors[:5])}"
        if len(errors) > 5:
            msg += f" (+{len(errors)-5} more)"
    return {"message": msg}

@app.put("/api/students/{user_id}")
def update_student(user_id: str, full_name: str = Form(None), semester: int = Form(None),
                   mobile: str = Form(None), email: str = Form(None),
                   section: str = Form(None), address: str = Form(None),
                   admission_year: int = Form(None), course_id: str = Form(None),
                   department_id: str = Form(None), _=Depends(get_admin)):
    db = SessionLocal()
    sp = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if not sp:
        db.close()
        raise HTTPException(status_code=404)
    if full_name: sp.full_name = full_name
    if semester: sp.semester = semester
    if mobile: sp.mobile = mobile
    if section: sp.section = section
    if address: sp.address = address
    if admission_year: sp.admission_year = admission_year
    if course_id: sp.course_id = course_id
    if department_id: sp.department_id = department_id
    if email and sp.user: sp.user.email = email
    db.commit()
    db.close()
    return {"message": "Student updated"}

@app.delete("/api/students/{user_id}")
def delete_student(user_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    sp = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if not sp:
        db.close()
        raise HTTPException(status_code=404)
    user = db.query(User).filter(User.id == user_id).first()
    db.delete(sp)
    if user:
        user.status = "DISABLED"
    db.commit()
    db.close()
    return {"message": "Student deleted"}

# ─── STUDENT: Upload Document ───
@app.post("/api/student/upload")
async def student_upload(
    file: UploadFile = File(...), document_type_id: str = Form(...),
    department_id: str = Form(...), assigned_to: str = Form(...),
    title: str = Form(""), description: str = Form(""),
    user: User = Depends(get_current_user)
):
    sp = SessionLocal().query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    if not sp:
        raise HTTPException(status_code=403, detail="Only students can upload")
    doc_id = str(uuid.uuid4())
    path = f"{UPLOAD_FOLDER}/{doc_id}.pdf"
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    db = SessionLocal()
    vid = str(uuid.uuid4())
    doc = Document(id=doc_id, file_path=path, document_name=title or file.filename or f"{doc_id}.pdf",
                   document_type_id=document_type_id, uploaded_by=user.id,
                   department_id=department_id, assigned_to=assigned_to, status="PENDING",
                   verification_id=vid)
    db.add(doc)
    db.commit()

    assignee = db.query(FacultyProfile).filter(FacultyProfile.user_id == assigned_to).first()
    if assignee:
        create_notification(assigned_to, "New Document",
                            f"{sp.full_name} uploaded a document for your review", "info", doc_id)
        dept_name = sp.department.name if sp.department else "N/A"
        dt = db.query(DocumentType).filter(DocumentType.id == document_type_id).first()
        dt_name = dt.name if dt else "N/A"
        notify_email(assigned_to, "New Document Received",
                     f"Dear {assignee.full_name},\n\n"
                     f"A new document has been submitted for your review.\n\n"
                     f"Student Name: {sp.full_name}\n"
                     f"Enrollment Number: {sp.enrollment_number}\n"
                     f"Department: {dept_name}\n"
                     f"Document Type: {dt_name}\n"
                     f"Upload Date: {datetime.utcnow().strftime('%d %b %Y %H:%M')}\n\n"
                     f"Please log in to the system to review and take action.\n\n— Academicia Document System")

    log_activity(user.id, "UPLOAD", f"Uploaded document: {file.filename}", doc_id)
    db.close()
    return {"message": "Document uploaded", "document_id": doc_id}

# ─── FACULTY: Upload Document ───
@app.post("/api/faculty/upload")
async def faculty_upload(
    file: UploadFile = File(...), document_type_id: str = Form(...),
    department_id: str = Form(...), assigned_to: str = Form(...),
    title: str = Form(""), description: str = Form(""),
    user: User = Depends(get_current_user)
):
    fp = SessionLocal().query(FacultyProfile).filter(FacultyProfile.user_id == user.id).first()
    if not fp:
        raise HTTPException(status_code=403, detail="Only faculty can upload here")
    doc_id = str(uuid.uuid4())
    path = f"{UPLOAD_FOLDER}/{doc_id}.pdf"
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    db = SessionLocal()
    doc = Document(id=doc_id, file_path=path, document_name=title or file.filename or f"{doc_id}.pdf",
                   document_type_id=document_type_id, uploaded_by=user.id,
                   department_id=department_id, assigned_to=assigned_to, status="PENDING",
                   verification_id=str(uuid.uuid4()))
    db.add(doc)
    db.commit()

    assignee = db.query(FacultyProfile).filter(FacultyProfile.user_id == assigned_to).first()
    if assignee:
        create_notification(assigned_to, "New Document",
                            f"{fp.full_name} (Faculty) uploaded a document for your review", "info", doc_id)
        dt = db.query(DocumentType).filter(DocumentType.id == document_type_id).first()
        dt_name = dt.name if dt else "N/A"
        notify_email(assigned_to, "New Document Received",
                     f"Dear {assignee.full_name},\n\n"
                     f"A new document has been submitted for your review.\n\n"
                     f"Faculty Name: {fp.full_name}\n"
                     f"Employee ID: {fp.employee_id}\n"
                     f"Department: {fp.department.name if fp.department else 'N/A'}\n"
                     f"Document Type: {dt_name}\n"
                     f"Upload Date: {datetime.utcnow().strftime('%d %b %Y %H:%M')}\n\n"
                     f"Please log in to the system to review and take action.\n\n— Academicia Document System")

    log_activity(user.id, "UPLOAD", f"Faculty uploaded document: {file.filename}", doc_id)
    db.close()
    return {"message": "Document uploaded", "document_id": doc_id}

# ─── FACULTY: My Uploaded Documents ───
@app.get("/api/faculty/my-uploads")
def faculty_uploads(user: User = Depends(get_current_user)):
    db = SessionLocal()
    docs = db.query(Document).filter(Document.uploaded_by == user.id).order_by(Document.created_at.desc()).all()
    result = []
    for d in docs:
        dt = db.query(DocumentType).filter(DocumentType.id == d.document_type_id).first()
        assignee = db.query(FacultyProfile).filter(FacultyProfile.user_id == d.assigned_to).first()
        result.append({
            "id": d.id, "document_name": d.document_name, "document_type": dt.name if dt else "Unknown",
            "assigned_to": assignee.full_name if assignee else "Unknown",
            "status": d.status, "created_at": d.created_at.isoformat() if d.created_at else None,
            "expiry_date": d.expiry_date.isoformat() if d.expiry_date else None,
            "archived": d.archived,
            "signed_pdf": f"/output/{d.id}_signed.pdf" if d.signed_pdf_path else None
        })
    db.close()
    return result

# ─── STUDENT: My Documents ───
@app.get("/api/student/documents")
def student_documents(user: User = Depends(get_current_user)):
    db = SessionLocal()
    docs = db.query(Document).filter(Document.uploaded_by == user.id).order_by(Document.created_at.desc()).all()
    result = []
    for d in docs:
        dt = db.query(DocumentType).filter(DocumentType.id == d.document_type_id).first()
        assignee = db.query(FacultyProfile).filter(FacultyProfile.user_id == d.assigned_to).first()
        approvals = db.query(Approval).filter(Approval.document_id == d.id).order_by(Approval.created_at).all()
        result.append({
            "id": d.id, "document_name": d.document_name, "document_type": dt.name if dt else "Unknown",
            "assigned_to": assignee.full_name if assignee else "Unknown",
            "status": d.status, "created_at": d.created_at.isoformat() if d.created_at else None,
            "expiry_date": d.expiry_date.isoformat() if d.expiry_date else None,
            "archived": d.archived,
            "signed_pdf": f"/output/{d.id}_signed.pdf" if d.signed_pdf_path else None,
            "approvals": [{"action": a.action, "comment": a.comment, "by": a.approver_id, "at": a.created_at.isoformat() if a.created_at else None} for a in approvals]
        })
    db.close()
    return result

# ─── FACULTY: Dashboard ───
@app.get("/api/faculty/dashboard")
def faculty_dashboard(user: User = Depends(get_current_user)):
    db = SessionLocal()
    pending = db.query(Document).filter(Document.assigned_to == user.id, Document.status == "PENDING").count()
    approved = db.query(Document).filter(Document.assigned_to == user.id, Document.status == "APPROVED").count()
    signed = db.query(Document).filter(Document.assigned_to == user.id, Document.status == "SIGNED").count()
    rejected = db.query(Document).filter(Document.assigned_to == user.id, Document.status == "REJECTED").count()
    today = datetime.utcnow().replace(hour=0, minute=0, second=0)
    approved_today = db.query(Document).filter(
        Document.assigned_to == user.id, Document.status == "APPROVED",
        Document.updated_at >= today
    ).count()
    db.close()
    return {"pending": pending, "approved": approved, "signed": signed,
            "rejected": rejected, "approved_today": approved_today}

@app.get("/api/faculty/documents")
def faculty_documents(status: str = "", search: str = "", page: int = 1, per_page: int = 20,
                      user: User = Depends(get_current_user)):
    db = SessionLocal()
    q = db.query(Document).filter(Document.assigned_to == user.id)
    if status:
        q = q.filter(Document.status == status.upper())
    total = q.count()
    docs = q.order_by(Document.created_at.desc()).offset((page - 1) * per_page).limit(per_page).all()
    result = []
    for d in docs:
        student = db.query(StudentProfile).filter(StudentProfile.user_id == d.uploaded_by).first()
        faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == d.uploaded_by).first()
        uploader_name = student.full_name if student else (faculty.full_name if faculty else "Unknown")
        dt = db.query(DocumentType).filter(DocumentType.id == d.document_type_id).first()
        result.append({
            "id": d.id, "document_name": d.document_name,
            "student_name": uploader_name,
            "enrollment_number": student.enrollment_number if student else "",
            "department": student.department.name if student and student.department else (faculty.department.name if faculty and faculty.department else ""),
            "document_type": dt.name if dt else "Unknown",
            "status": d.status, "created_at": d.created_at.isoformat() if d.created_at else None
        })
    db.close()
    return {"items": result, "total": total, "page": page, "per_page": per_page}

# ─── FACULTY: Approve / Reject / Sign ───
@app.post("/api/faculty/document/{doc_id}/approve")
def approve_document(doc_id: str, comment: str = Form(""), user: User = Depends(get_current_user)):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id, Document.assigned_to == user.id).first()
    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    try:
        Base.metadata.create_all(bind=engine)
        doc.status = "APPROVED"
        doc.updated_at = datetime.utcnow()
        db.add(Approval(id=str(uuid.uuid4()), document_id=doc_id, approver_id=user.id, action="APPROVED", comment=comment))
        db.commit()
        create_notification(doc.uploaded_by, "Document Approved", f"Your document {doc.document_name} was approved", "success", doc_id)
        notify_email(doc.uploaded_by, "Document Approved",
                     f"Your document '{doc.document_name}' has been approved by the reviewer.\n\n"
                     f"Comment: {comment or 'No comments'}\n\n— Academicia Document System")
        log_activity(user.id, "APPROVE", f"Approved document: {doc.document_name}", doc_id)
        db.close()
        return {"message": "Document approved"}
    except Exception as e:
        db.close()
        logger.error(f"Approve failed for {doc_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to approve: {str(e)}")

@app.post("/api/faculty/document/{doc_id}/reject")
def reject_document(doc_id: str, reason: str = Form(...), user: User = Depends(get_current_user)):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id, Document.assigned_to == user.id).first()
    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    try:
        Base.metadata.create_all(bind=engine)
        doc.status = "REJECTED"
        doc.rejection_reason = reason
        doc.updated_at = datetime.utcnow()
        db.add(Approval(id=str(uuid.uuid4()), document_id=doc_id, approver_id=user.id, action="REJECTED", comment=reason))
        db.commit()
        create_notification(doc.uploaded_by, "Document Rejected", f"Your document {doc.document_name} was rejected: {reason}", "error", doc_id)
        notify_email(doc.uploaded_by, "Document Rejected",
                     f"Your document '{doc.document_name}' has been rejected.\n\n"
                     f"Reason: {reason}\n\n— Academicia Document System")
        log_activity(user.id, "REJECT", f"Rejected document: {doc.document_name}", doc_id)
        db.close()
        return {"message": "Document rejected"}
    except Exception as e:
        db.close()
        logger.error(f"Reject failed for {doc_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to reject: {str(e)}")

@app.post("/api/faculty/document/{doc_id}/sign")
def sign_document(doc_id: str, qr_x: int = Form(450), qr_y: int = Form(700),
                  qr_page: int = Form(0), qr_size: int = Form(150),
                  user: User = Depends(get_current_user)):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id, Document.assigned_to == user.id).first()
    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    try:
        Base.metadata.create_all(bind=engine)

        # Ensure verification_id exists
        if not doc.verification_id:
            doc.verification_id = str(uuid.uuid4())
            logger.info(f"Generated new verification_id for doc {doc_id}: {doc.verification_id}")
        else:
            logger.info(f"Using existing verification_id for doc {doc_id}: {doc.verification_id}")

        base_url = VERIFICATION_BASE_URL
        verification_link = f"{base_url}/verify/{doc.verification_id}"
        logger.info(f"Verification link: {verification_link}")

        # Generate QR code
        qr = qrcode.QRCode(box_size=10, border=1)
        qr.add_data(verification_link)
        qr.make(fit=True)
        qr_img = qr.make_image(fill_color="black", back_color="white").convert('RGB')
        qr_path = os.path.join(OUTPUT_FOLDER, f"{doc_id}_qr.png")
        qr_img.save(qr_path)
        logger.info(f"QR code saved to {qr_path}")

        # Merge QR into PDF
        reader = PdfReader(doc.file_path)
        writer = PdfWriter()
        for i, pg in enumerate(reader.pages):
            if i == qr_page:
                mb = pg.mediabox
                overlay = os.path.join(OUTPUT_FOLDER, f"{doc_id}_overlay.pdf")
                c = canvas.Canvas(overlay, pagesize=(float(mb.width), float(mb.height)))
                c.drawImage(qr_path, qr_x, qr_y, width=qr_size, height=qr_size, mask='auto')
                c.save()
                ov = PdfReader(overlay)
                pg.merge_page(ov.pages[0], over=True)
            writer.add_page(pg)
        final = os.path.join(OUTPUT_FOLDER, f"{doc_id}_signed.pdf")
        with open(final, "wb") as f:
            writer.write(f)

        doc.signed_pdf_path = final
        doc.qr_position_x = qr_x
        doc.qr_position_y = qr_y
        doc.qr_page = qr_page
        doc.qr_size = qr_size
        doc.status = "SIGNED"
        doc.updated_at = datetime.utcnow()
        doc.expiry_date = datetime.utcnow() + timedelta(days=DOCUMENT_EXPIRY_DAYS)
        db.add(Approval(id=str(uuid.uuid4()), document_id=doc_id, approver_id=user.id, action="SIGNED"))
        db.commit()
        logger.info(f"Document {doc_id} signed successfully")

        create_notification(doc.uploaded_by, "Document Signed", f"Your document {doc.document_name} has been digitally signed", "success", doc_id)
        notify_email(doc.uploaded_by, "Document Successfully Signed",
                     f"Dear Student,\n\n"
                     f"Your document '{doc.document_name}' has been digitally signed.\n\n"
                     f"Verification ID: {doc.verification_id}\n"
                     f"Verification Link: {verification_link}\n\n"
                     f"This document will expire on {doc.expiry_date.strftime('%d %b %Y')}.\n\n— Academicia Document System")
        log_activity(user.id, "SIGN", f"Signed document: {doc.document_name}", doc_id)
        db.close()
        return {"message": "Document signed", "signed_pdf": f"/output/{doc_id}_signed.pdf", "verification_link": verification_link}
    except Exception as e:
        db.close()
        logger.error(f"Sign failed for {doc_id}: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"Failed to sign document: {str(e)}")

# ─── ADMIN: Dashboard ───
@app.get("/api/admin/dashboard")
def admin_dashboard(_=Depends(get_admin)):
    db = SessionLocal()
    students = db.query(StudentProfile).count()
    faculty = db.query(FacultyProfile).count()
    depts = db.query(Department).count()
    docs = db.query(Document).count()
    pending = db.query(Document).filter(Document.status == "PENDING").count()
    approved = db.query(Document).filter(Document.status == "APPROVED").count()
    signed = db.query(Document).filter(Document.status == "SIGNED").count()
    rejected = db.query(Document).filter(Document.status == "REJECTED").count()

    expiry_cutoff = datetime.utcnow() + timedelta(days=30)
    expiring_soon = db.query(Document).filter(
        Document.expiry_date != None, Document.expiry_date <= expiry_cutoff,
        Document.archived == False
    ).count()
    archived_count = db.query(Document).filter(Document.archived == True).count()

    dept_docs = db.query(Department.name, func.count(Document.id)).join(
        Document, Department.id == Document.department_id, isouter=True
    ).group_by(Department.name).all()

    recent = db.query(ActivityLog).order_by(ActivityLog.created_at.desc()).limit(10).all()
    db.close()
    return {
        "total_students": students, "total_faculty": faculty, "total_departments": depts,
        "total_documents": docs, "pending": pending, "approved": approved,
        "signed": signed, "rejected": rejected, "archived": archived_count,
        "expiring_soon": expiring_soon,
        "department_docs": [{"name": d[0], "count": d[1]} for d in dept_docs],
        "recent_activities": [{"action": a.action, "description": a.description, "time": a.created_at.isoformat() if a.created_at else None} for a in recent]
    }

# ─── ADMIN: Document Types ───
@app.get("/api/document-types")
def list_doc_types():
    db = SessionLocal()
    types = db.query(DocumentType).all()
    db.close()
    return [{"id": t.id, "name": t.name, "description": t.description} for t in types]

@app.get("/api/admin/document-types")
def admin_doc_types(_=Depends(get_admin)):
    db = SessionLocal()
    types = db.query(DocumentType).all()
    db.close()
    return [{"id": t.id, "name": t.name, "description": t.description} for t in types]

@app.post("/api/admin/document-types")
def create_doc_type(name: str = Form(...), description: str = Form(""), _=Depends(get_admin)):
    db = SessionLocal()
    dt = DocumentType(id=str(uuid.uuid4()), name=name, description=description)
    db.add(dt)
    db.commit()
    db.close()
    return {"message": "Document type created"}

@app.put("/api/admin/document-types/{type_id}")
def update_doc_type(type_id: str, name: str = Form(...), description: str = Form(""), _=Depends(get_admin)):
    db = SessionLocal()
    dt = db.query(DocumentType).filter(DocumentType.id == type_id).first()
    if not dt:
        db.close()
        raise HTTPException(status_code=404)
    dt.name = name
    dt.description = description
    db.commit()
    db.close()
    return {"message": "Document type updated"}

@app.delete("/api/admin/document-types/{type_id}")
def delete_doc_type(type_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    dt = db.query(DocumentType).filter(DocumentType.id == type_id).first()
    if not dt:
        db.close()
        raise HTTPException(status_code=404)
    db.delete(dt)
    db.commit()
    db.close()
    return {"message": "Document type deleted"}

# ─── ADMIN: All Documents ───
@app.get("/api/admin/documents")
def admin_documents(
    department_id: str = "",
    course_id: str = "",
    faculty_id: str = "",
    document_type_id: str = "",
    status: str = "",
    search: str = "",
    date_from: str = "",
    date_to: str = "",
    expiry_status: str = "",
    sort_by: str = "created_at",
    sort_order: str = "desc",
    page: int = 1,
    per_page: int = 25,
    _=Depends(get_admin)
):
    db = SessionLocal()
    q = db.query(
        Document,
        StudentProfile.full_name.label("student_name"),
        StudentProfile.enrollment_number,
        StudentProfile.semester,
        StudentProfile.course_id,
        Course.name.label("course_name"),
        Department.name.label("department_name"),
        FacultyProfile.full_name.label("faculty_name"),
        DocumentType.name.label("doc_type_name")
    ).outerjoin(StudentProfile, StudentProfile.user_id == Document.uploaded_by
    ).outerjoin(Course, Course.id == StudentProfile.course_id
    ).outerjoin(Department, Department.id == Document.department_id
    ).outerjoin(FacultyProfile, FacultyProfile.user_id == Document.assigned_to
    ).outerjoin(DocumentType, DocumentType.id == Document.document_type_id
    ).filter(Document.is_deleted == False)

    if search:
        like = f"%{search}%"
        q = q.filter(
            db.query(Document.id).filter(
                Document.document_name.ilike(like) |
                StudentProfile.full_name.ilike(like) |
                StudentProfile.enrollment_number.ilike(like) |
                Document.id.ilike(like)
            ).exists()
        )
    if department_id:
        q = q.filter(Document.department_id == department_id)
    if course_id:
        q = q.filter(StudentProfile.course_id == course_id)
    if faculty_id:
        q = q.filter(Document.assigned_to == faculty_id)
    if document_type_id:
        q = q.filter(Document.document_type_id == document_type_id)
    if status:
        q = q.filter(Document.status == status.upper())
    if date_from:
        try:
            q = q.filter(Document.created_at >= datetime.fromisoformat(date_from))
        except ValueError:
            pass
    if date_to:
        try:
            to_dt = datetime.fromisoformat(date_to) + timedelta(days=1)
            q = q.filter(Document.created_at <= to_dt)
        except ValueError:
            pass
    if expiry_status == "active":
        q = q.filter(Document.expiry_date >= datetime.utcnow())
    elif expiry_status == "expired":
        q = q.filter(Document.expiry_date < datetime.utcnow())

    total = q.count()

    sort_map = {
        "created_at": Document.created_at,
        "status": Document.status,
        "department_name": Department.name,
        "student_name": StudentProfile.full_name,
    }
    sort_col = sort_map.get(sort_by, Document.created_at)
    sort_fn = sort_col.desc() if sort_order == "desc" else sort_col.asc()
    docs = q.order_by(sort_fn).offset((page - 1) * per_page).limit(per_page).all()

    items = []
    for row in docs:
        d = row[0]
        items.append({
            "id": d.id,
            "document_name": d.document_name or "Untitled",
            "student_name": row.student_name or "Unknown",
            "enrollment_number": row.enrollment_number or "",
            "semester": row.semester,
            "course_name": row.course_name,
            "department_name": row.department_name or "",
            "faculty_name": row.faculty_name or "Unassigned",
            "doc_type_name": row.doc_type_name or "Unknown",
            "status": d.status,
            "created_at": d.created_at.isoformat() if d.created_at else None,
            "expiry_date": d.expiry_date.isoformat() if d.expiry_date else None,
            "archived": d.archived,
            "has_signed_pdf": d.signed_pdf_path is not None,
        })

    now = datetime.utcnow()
    base = db.query(Document).filter(Document.is_deleted == False)
    stats = {
        "total": total,
        "pending": base.filter(Document.status == "PENDING").count(),
        "approved": base.filter(Document.status == "APPROVED").count(),
        "rejected": base.filter(Document.status == "REJECTED").count(),
        "signed": base.filter(Document.status == "SIGNED").count(),
        "expired": base.filter(Document.expiry_date < now, Document.expiry_date != None).count(),
    }

    db.close()
    return {"items": items, "total": total, "page": page, "per_page": per_page, "stats": stats}

# ─── ADMIN: Single Document Detail ───
@app.get("/api/admin/document/{doc_id}")
def admin_document_detail(doc_id: str, _=Depends(get_admin)):
    db = SessionLocal()
    d = db.query(Document).filter(Document.id == doc_id, Document.is_deleted == False).first()
    if not d:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    student = db.query(StudentProfile).filter(StudentProfile.user_id == d.uploaded_by).first()
    faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == d.assigned_to).first()
    dt = db.query(DocumentType).filter(DocumentType.id == d.document_type_id).first()
    dept = db.query(Department).filter(Department.id == d.department_id).first()
    course = db.query(Course).filter(Course.id == (student.course_id if student else None)).first() if student else None
    uploader = db.query(User).filter(User.id == d.uploaded_by).first()
    student_dept = db.query(Department).filter(Department.id == student.department_id).first() if student else None
    faculty_dept = db.query(Department).filter(Department.id == faculty.department_id).first() if faculty else None
    approvals = db.query(Approval).filter(Approval.document_id == d.id).order_by(Approval.created_at.asc()).all()
    approver_names = {}
    for a in approvals:
        if a.approver_id not in approver_names:
            sp = db.query(StudentProfile).filter(StudentProfile.user_id == a.approver_id).first()
            fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == a.approver_id).first()
            approver_names[a.approver_id] = (sp or fp).full_name if (sp or fp) else "Unknown"
    db.close()
    return {
        "id": d.id,
        "document_name": d.document_name or "Untitled",
        "file_path": d.file_path,
        "signed_pdf_path": d.signed_pdf_path,
        "verification_id": d.verification_id,
        "status": d.status,
        "rejection_reason": d.rejection_reason,
        "created_at": d.created_at.isoformat() if d.created_at else None,
        "updated_at": d.updated_at.isoformat() if d.updated_at else None,
        "expiry_date": d.expiry_date.isoformat() if d.expiry_date else None,
        "archived": d.archived,
        "qr_position_x": d.qr_position_x,
        "qr_position_y": d.qr_position_y,
        "qr_page": d.qr_page,
        "qr_size": d.qr_size,
        "student": {
            "name": student.full_name if student else "Unknown",
            "enrollment": student.enrollment_number if student else "",
            "email": uploader.email if uploader else "",
            "semester": student.semester if student else None,
            "course": course.name if course else "",
            "department": student_dept.name if student_dept else "",
        } if student else None,
        "faculty": {
            "name": faculty.full_name if faculty else "Unassigned",
            "employee_id": faculty.employee_id if faculty else "",
            "designation": faculty.designation if faculty else "",
            "department": faculty_dept.name if faculty_dept else "",
        } if faculty else None,
        "document_type": dt.name if dt else "Unknown",
        "department": dept.name if dept else "",
        "approvals": [{
            "id": a.id,
            "action": a.action,
            "comment": a.comment or "",
            "by": approver_names.get(a.approver_id, "Unknown"),
            "created_at": a.created_at.isoformat() if a.created_at else None,
        } for a in approvals],
        "verification_url": f"{VERIFICATION_BASE_URL}/verify/{d.verification_id}" if d.verification_id else None,
    }

# ─── ADMIN: Delete Document (soft) ───
@app.delete("/api/admin/document/{doc_id}")
def admin_delete_document(doc_id: str, admin_user: User = Depends(get_admin)):
    db = SessionLocal()
    d = db.query(Document).filter(Document.id == doc_id, Document.is_deleted == False).first()
    if not d:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    d.is_deleted = True
    try:
        if d.file_path and os.path.exists(d.file_path):
            os.remove(d.file_path)
    except Exception:
        pass
    try:
        if d.signed_pdf_path and os.path.exists(d.signed_pdf_path):
            os.remove(d.signed_pdf_path)
    except Exception:
        pass
    try:
        if d.signature_path and os.path.exists(d.signature_path):
            os.remove(d.signature_path)
    except Exception:
        pass
    db.query(Approval).filter(Approval.document_id == doc_id).delete()
    db.query(Notification).filter(Notification.document_id == doc_id).delete()
    db.commit()
    db.close()
    log_activity(admin_user.id, "DELETE_DOCUMENT", f"Deleted document {doc_id}", document_id=doc_id)
    return {"message": "Document deleted successfully"}

# ─── ADMIN: Bulk Delete Documents ───
@app.delete("/api/admin/documents/bulk")
def admin_bulk_delete_documents(ids: str = Query(..., description="Comma-separated document IDs"),
                                 admin_user: User = Depends(get_admin)):
    id_list = [x.strip() for x in ids.split(",") if x.strip()]
    if not id_list:
        raise HTTPException(status_code=400, detail="No document IDs provided")
    db = SessionLocal()
    docs = db.query(Document).filter(Document.id.in_(id_list), Document.is_deleted == False).all()
    deleted_count = 0
    for d in docs:
        d.is_deleted = True
        try:
            if d.file_path and os.path.exists(d.file_path):
                os.remove(d.file_path)
        except Exception:
            pass
        try:
            if d.signed_pdf_path and os.path.exists(d.signed_pdf_path):
                os.remove(d.signed_pdf_path)
        except Exception:
            pass
        try:
            if d.signature_path and os.path.exists(d.signature_path):
                os.remove(d.signature_path)
        except Exception:
            pass
        db.query(Approval).filter(Approval.document_id == d.id).delete()
        db.query(Notification).filter(Notification.document_id == d.id).delete()
        deleted_count += 1
    db.commit()
    db.close()
    log_activity(admin_user.id, "BULK_DELETE", f"Bulk deleted {deleted_count} documents")
    return {"message": f"{deleted_count} document(s) deleted", "count": deleted_count}

# ─── ADMIN: Export Documents ───
@app.get("/api/admin/documents/export")
def admin_export_documents(
    format: str = Query("csv", pattern="^(csv|xlsx)$"),
    department_id: str = "",
    course_id: str = "",
    faculty_id: str = "",
    document_type_id: str = "",
    status: str = "",
    search: str = "",
    date_from: str = "",
    date_to: str = "",
    expiry_status: str = "",
    _=Depends(get_admin)
):
    db = SessionLocal()
    q = db.query(
        Document,
        StudentProfile.full_name.label("student_name"),
        StudentProfile.enrollment_number,
        StudentProfile.semester,
        Course.name.label("course_name"),
        Department.name.label("department_name"),
        FacultyProfile.full_name.label("faculty_name"),
        DocumentType.name.label("doc_type_name")
    ).outerjoin(StudentProfile, StudentProfile.user_id == Document.uploaded_by
    ).outerjoin(Course, Course.id == StudentProfile.course_id
    ).outerjoin(Department, Department.id == Document.department_id
    ).outerjoin(FacultyProfile, FacultyProfile.user_id == Document.assigned_to
    ).outerjoin(DocumentType, DocumentType.id == Document.document_type_id
    ).filter(Document.is_deleted == False)

    if search:
        like = f"%{search}%"
        q = q.filter(
            db.query(Document.id).filter(
                Document.document_name.ilike(like) |
                StudentProfile.full_name.ilike(like) |
                StudentProfile.enrollment_number.ilike(like) |
                Document.id.ilike(like)
            ).exists()
        )
    if department_id:
        q = q.filter(Document.department_id == department_id)
    if course_id:
        q = q.filter(StudentProfile.course_id == course_id)
    if faculty_id:
        q = q.filter(Document.assigned_to == faculty_id)
    if document_type_id:
        q = q.filter(Document.document_type_id == document_type_id)
    if status:
        q = q.filter(Document.status == status.upper())
    if date_from:
        try:
            q = q.filter(Document.created_at >= datetime.fromisoformat(date_from))
        except ValueError:
            pass
    if date_to:
        try:
            to_dt = datetime.fromisoformat(date_to) + timedelta(days=1)
            q = q.filter(Document.created_at <= to_dt)
        except ValueError:
            pass
    if expiry_status == "active":
        q = q.filter(Document.expiry_date >= datetime.utcnow())
    elif expiry_status == "expired":
        q = q.filter(Document.expiry_date < datetime.utcnow())

    rows = q.order_by(Document.created_at.desc()).all()

    import csv as csv_module, io
    output = io.StringIO()
    writer = csv_module.writer(output)
    writer.writerow(["Document ID", "Document Name", "Student Name", "Enrollment Number",
                      "Department", "Course", "Semester", "Faculty", "Document Type",
                      "Status", "Upload Date", "Expiry Date", "Archived"])
    for row in rows:
        d = row[0]
        writer.writerow([
            d.id,
            d.document_name or "",
            row.student_name or "",
            row.enrollment_number or "",
            row.department_name or "",
            row.course_name or "",
            row.semester or "",
            row.faculty_name or "",
            row.doc_type_name or "",
            d.status,
            d.created_at.isoformat() if d.created_at else "",
            d.expiry_date.isoformat() if d.expiry_date else "",
            "Yes" if d.archived else "No",
        ])
    db.close()
    csv_content = output.getvalue()
    output.close()
    return Response(content=csv_content, media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=documents_export.csv"})

# ─── NOTIFICATIONS ───
@app.get("/api/notifications")
def get_notifications(user: User = Depends(get_current_user)):
    db = SessionLocal()
    notifs = db.query(Notification).filter(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(50).all()
    unread = db.query(Notification).filter(Notification.user_id == user.id, Notification.is_read == False).count()
    db.close()
    return {
        "unread": unread,
        "items": [{"id": n.id, "title": n.title, "message": n.message, "type": n.type,
                   "is_read": n.is_read, "document_id": n.document_id,
                   "created_at": n.created_at.isoformat() if n.created_at else None} for n in notifs]
    }

@app.post("/api/notifications/{notif_id}/read")
def mark_read(notif_id: str, user: User = Depends(get_current_user)):
    db = SessionLocal()
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if n:
        n.is_read = True
        db.commit()
    db.close()
    return {"message": "Marked as read"}

# ─── ACTIVITY LOGS ───
@app.get("/api/activity-logs")
def get_activity_logs(page: int = 1, per_page: int = 20, action: str = "",
                      user_id: str = "", date_from: str = "", date_to: str = "",
                      _=Depends(get_admin)):
    db = SessionLocal()
    q = db.query(ActivityLog)
    if action:
        q = q.filter(ActivityLog.action == action.upper())
    if user_id:
        q = q.filter(ActivityLog.user_id == user_id)
    if date_from:
        q = q.filter(ActivityLog.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(ActivityLog.created_at <= datetime.fromisoformat(date_to))
    total = q.count()
    logs = q.order_by(ActivityLog.created_at.desc()).offset(
        (page - 1) * per_page).limit(per_page).all()
    result = []
    for l in logs:
        uname = None
        sp = db.query(StudentProfile).filter(StudentProfile.user_id == l.user_id).first()
        if sp:
            uname = sp.full_name
        else:
            fp = db.query(FacultyProfile).filter(FacultyProfile.user_id == l.user_id).first()
            if fp:
                uname = fp.full_name
            else:
                u = db.query(User).filter(User.id == l.user_id).first()
                uname = u.email if u else l.user_id
        result.append({
            "id": l.id, "action": l.action, "description": l.description,
            "user_id": l.user_id, "user_name": uname,
            "document_id": l.document_id,
            "created_at": l.created_at.isoformat() if l.created_at else None
        })
    db.close()
    return {"total": total, "page": page, "per_page": per_page, "items": result}

# ─── VERIFICATION ───
@app.get("/api/verify/{verification_id}")
def verify_document_api(verification_id: str):
    if not verification_id or verification_id == "undefined":
        return JSONResponse(status_code=400, content={"status": "INVALID", "message": "Invalid verification ID"})
    try:
        db = SessionLocal()
        doc = db.query(Document).filter(Document.verification_id == verification_id).first()
        if not doc:
            db.close()
            logger.warning(f"Verification failed: no document found for ID {verification_id}")
            return JSONResponse(status_code=200, content={"status": "INVALID", "message": "Document not found"})

        student = db.query(StudentProfile).filter(StudentProfile.user_id == doc.uploaded_by).first()
        faculty = db.query(FacultyProfile).filter(FacultyProfile.user_id == doc.assigned_to).first()
        dt = db.query(DocumentType).filter(DocumentType.id == doc.document_type_id).first()
        dept = db.query(Department).filter(Department.id == doc.department_id).first() if doc.department_id else None
        approvals = db.query(Approval).filter(Approval.document_id == doc.id).order_by(Approval.created_at).all()
        db.close()

        logger.info(f"Verification success: doc={doc.id}, status={doc.status}, vid={verification_id}")

        # Resolve approver names
        approvals_list = []
        for a in approvals:
            approver_name = None
            afp = db.query(FacultyProfile).filter(FacultyProfile.user_id == a.approver_id).first()
            if afp:
                approver_name = afp.full_name
            if not approver_name:
                astu = db.query(StudentProfile).filter(StudentProfile.user_id == a.approver_id).first()
                if astu:
                    approver_name = astu.full_name
            approvals_list.append({
                "action": a.action,
                "by": approver_name or a.approver_id,
                "comment": a.comment,
                "at": a.created_at.isoformat() + "Z" if a.created_at else None
            })

        return {
            "status": "VALID" if doc.status == "SIGNED" else doc.status,
            "document_name": doc.document_name,
            "document_type": dt.name if dt else None,
            "uploader_name": student.full_name if student else None,
            "enrollment_number": student.enrollment_number if student else None,
            "department": dept.name if dept else None,
            "signer_name": faculty.full_name if faculty else None,
            "faculty_designation": faculty.designation if faculty else None,
            "uploaded_at": doc.created_at.isoformat() + "Z" if doc.created_at else None,
            "signed_at": doc.updated_at.isoformat() + "Z" if doc.updated_at else None,
            "document_id": doc.id,
            "verification_id": doc.verification_id,
            "signed_pdf_url": f"/output/{doc.id}_signed.pdf" if doc.signed_pdf_path else None,
            "approvals": approvals_list
        }
    except Exception as e:
        logger.error(f"Verification error for {verification_id}: {traceback.format_exc()}")
        return JSONResponse(status_code=500, content={"status": "ERROR", "message": f"Verification error: {str(e)}"})

# ─── ARCHIVE EXPIRED DOCUMENTS ───
@app.post("/api/admin/archive-expired")
def archive_expired(_=Depends(get_admin)):
    db = SessionLocal()
    now = datetime.utcnow()
    expired = db.query(Document).filter(
        Document.expiry_date <= now, Document.archived == False
    ).all()
    count = 0
    for d in expired:
        d.archived = True
        d.status = "ARCHIVED"
        count += 1
    db.commit()
    db.close()
    return {"message": f"{count} documents archived", "count": count}

@app.get("/api/admin/documents/expiring-soon")
def expiring_soon(days: int = 30, _=Depends(get_admin)):
    db = SessionLocal()
    cutoff = datetime.utcnow() + timedelta(days=days)
    docs = db.query(Document).filter(
        Document.expiry_date != None,
        Document.expiry_date <= cutoff,
        Document.archived == False
    ).order_by(Document.expiry_date).all()
    result = []
    for d in docs:
        student = db.query(StudentProfile).filter(StudentProfile.user_id == d.uploaded_by).first()
        result.append({
            "id": d.id, "document_name": d.document_name,
            "student_name": student.full_name if student else "Unknown",
            "expiry_date": d.expiry_date.isoformat() if d.expiry_date else None,
            "days_left": (d.expiry_date - datetime.utcnow()).days if d.expiry_date else 0
        })
    db.close()
    return result

# ─── DOWNLOAD SIGNED PDF ───
@app.get("/api/document/{doc_id}/download")
def download_signed_pdf(doc_id: str, user: User = Depends(get_current_user)):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.uploaded_by != user.id and doc.assigned_to != user.id:
        admin = db.query(User.role_id).filter(User.id == user.id).first()
        role = db.query(Role).filter(Role.id == admin[0]).first() if admin else None
        if not role or role.name not in ("admin", "director", "dean"):
            db.close()
            raise HTTPException(status_code=403, detail="Access denied")
    if not doc.signed_pdf_path or not os.path.exists(doc.signed_pdf_path):
        db.close()
        raise HTTPException(status_code=404, detail="Signed PDF not available")
    db.close()
    return FileResponse(doc.signed_pdf_path, media_type="application/pdf",
                        filename=f"signed_{doc.document_name or doc_id}.pdf")

# ─── DOCUMENT FILE ───
@app.get("/api/document/{doc_id}")
def get_document_file(doc_id: str, user: User = Depends(get_current_user)):
    db = SessionLocal()
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        db.close()
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.uploaded_by != user.id and doc.assigned_to != user.id:
        db.close()
        raise HTTPException(status_code=403, detail="Access denied")
    path = doc.signed_pdf_path if (doc.signed_pdf_path and os.path.exists(doc.signed_pdf_path)) else doc.file_path
    db.close()
    return FileResponse(path, media_type="application/pdf")

# ─── FORGOT PASSWORD ───
@app.post("/api/auth/forgot-password/send-otp")
def send_otp(email: str = Form(...)):
    if not email:
        raise HTTPException(status_code=400, detail="Email is required")
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    db.close()
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email")
    if user.status != "active":
        raise HTTPException(status_code=403, detail="Account is inactive")
    try:
        otp = generate_otp()
        store_otp(email, otp, expiry_minutes=5)
        sent = send_email(email, "Password Reset OTP",
                          f"Your OTP for password reset is: {otp}\n\n"
                          f"This OTP is valid for 5 minutes and can only be used once.\n\n"
                          f"If you did not request this, please ignore this email.\n\n— Academicia Document System")
        if sent is True:
            logger.info(f"OTP sent to {email}")
            return {"message": "OTP sent successfully"}
        logger.warning(f"Failed to send OTP to {email}")
        raise HTTPException(status_code=500, detail="Failed to send OTP email. Please check SMTP configuration or try again later.")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"send_otp error for {email}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to send OTP: {str(e)}")

@app.post("/api/auth/forgot-password/verify-otp")
def verify_otp_ep(email: str = Form(...), otp: str = Form(...)):
    if not email or not otp:
        raise HTTPException(status_code=400, detail="Email and OTP are required")
    if not verify_otp(email, otp):
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    reset_token = create_access_token(data={"sub": email, "purpose": "reset_password"}, expires_delta=timedelta(minutes=10))
    return {"reset_token": reset_token, "message": "OTP verified"}

@app.post("/api/auth/forgot-password/reset")
def reset_password_ep(email: str = Form(...), new_password: str = Form(...), reset_token: str = Form(...)):
    if not email or not new_password or not reset_token:
        raise HTTPException(status_code=400, detail="Email, password, and reset token are required")
    if len(new_password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters")
    try:
        payload = jwt.decode(reset_token, SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("sub") != email or payload.get("purpose") != "reset_password":
            raise HTTPException(status_code=400, detail="Invalid reset token")
    except JWTError:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    db = SessionLocal()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        db.close()
        raise HTTPException(status_code=404, detail="User not found")
    if user.status != "active":
        db.close()
        raise HTTPException(status_code=403, detail="Account is inactive")
    user.hashed_password = hash_password(new_password)
    db.commit()
    db.close()
    return {"message": "Password reset successfully"}
