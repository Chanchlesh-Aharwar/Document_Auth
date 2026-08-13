import os
from sqlalchemy import create_engine, Column, String, DateTime, Integer, Text, Boolean, Float, ForeignKey, UniqueConstraint, Table
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from datetime import datetime

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL environment variable is not set")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql://", 1)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class Role(Base):
    __tablename__ = "roles"
    id = Column(String, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, index=True)
    role_id = Column(String, ForeignKey("roles.id"), nullable=False)
    hashed_password = Column(String, nullable=True)
    email = Column(String, unique=True, nullable=True)
    status = Column(String, default="PENDING")
    activation_token_hash = Column(String, nullable=True)
    activation_expires_at = Column(DateTime, nullable=True)
    activated_at = Column(DateTime, nullable=True)
    last_login = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    role = relationship("Role", foreign_keys=[role_id])

class Department(Base):
    __tablename__ = "departments"
    id = Column(String, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    code = Column(String, unique=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

course_departments = Table(
    "course_departments", Base.metadata,
    Column("course_id", String, ForeignKey("courses.id"), primary_key=True),
    Column("department_id", String, ForeignKey("departments.id"), primary_key=True)
)

class Course(Base):
    __tablename__ = "courses"
    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    code = Column(String, nullable=True)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    duration_years = Column(Integer, default=4)
    created_at = Column(DateTime, default=datetime.utcnow)

    department = relationship("Department", foreign_keys=[department_id])
    departments = relationship("Department", secondary=course_departments, backref="courses")

class StudentProfile(Base):
    __tablename__ = "student_profiles"
    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True, nullable=True)
    enrollment_number = Column(String, unique=True, nullable=False, index=True)
    full_name = Column(String, nullable=False)
    department_id = Column(String, ForeignKey("departments.id"), nullable=False)
    course_id = Column(String, ForeignKey("courses.id"), nullable=False)
    semester = Column(Integer, default=1)
    section = Column(String, nullable=True)
    mobile = Column(String, nullable=True)
    address = Column(Text, nullable=True)
    admission_year = Column(Integer, nullable=True)

    user = relationship("User", foreign_keys=[user_id])
    department = relationship("Department", foreign_keys=[department_id])
    course = relationship("Course", foreign_keys=[course_id])

class FacultyProfile(Base):
    __tablename__ = "faculty_profiles"
    user_id = Column(String, ForeignKey("users.id"), primary_key=True, index=True)
    employee_id = Column(String, unique=True, nullable=False, index=True)
    full_name = Column(String, nullable=False)
    department_id = Column(String, ForeignKey("departments.id"), nullable=False)
    designation = Column(String, nullable=False)
    joining_date = Column(DateTime, nullable=True)
    qualification = Column(String, nullable=True)
    experience_years = Column(Integer, default=0)

    user = relationship("User", foreign_keys=[user_id])
    department = relationship("Department", foreign_keys=[department_id])

class DocumentType(Base):
    __tablename__ = "document_types"
    id = Column(String, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Document(Base):
    __tablename__ = "documents"
    id = Column(String, primary_key=True, index=True)
    file_path = Column(String, nullable=False)
    document_name = Column(String, nullable=True)
    document_type_id = Column(String, ForeignKey("document_types.id"), nullable=True)
    uploaded_by = Column(String, ForeignKey("users.id"), nullable=False)
    department_id = Column(String, ForeignKey("departments.id"), nullable=True)
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)
    status = Column(String, default="PENDING")
    rejection_reason = Column(Text, nullable=True)
    verification_id = Column(String, unique=True, nullable=True)
    signed_pdf_path = Column(String, nullable=True)
    signature_path = Column(String, nullable=True)
    qr_position_x = Column(Integer, nullable=True)
    qr_position_y = Column(Integer, nullable=True)
    qr_page = Column(Integer, default=0)
    qr_size = Column(Integer, default=150)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    expiry_date = Column(DateTime, nullable=True)
    archived = Column(Boolean, default=False)
    is_deleted = Column(Boolean, default=False)

    uploader = relationship("User", foreign_keys=[uploaded_by])
    assignee = relationship("User", foreign_keys=[assigned_to])
    document_type = relationship("DocumentType", foreign_keys=[document_type_id])
    department = relationship("Department", foreign_keys=[department_id])

class Approval(Base):
    __tablename__ = "approvals"
    id = Column(String, primary_key=True, index=True)
    document_id = Column(String, ForeignKey("documents.id"), nullable=False)
    approver_id = Column(String, ForeignKey("users.id"), nullable=False)
    action = Column(String, nullable=False)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", foreign_keys=[document_id])
    approver = relationship("User", foreign_keys=[approver_id])

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String, default="info")
    is_read = Column(Boolean, default=False)
    document_id = Column(String, ForeignKey("documents.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
    document = relationship("Document", foreign_keys=[document_id])

class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    action = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    document_id = Column(String, ForeignKey("documents.id"), nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
    document = relationship("Document", foreign_keys=[document_id])
