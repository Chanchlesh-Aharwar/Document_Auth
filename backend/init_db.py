import uuid
from backend.database import SessionLocal, engine, Base, Role, Department, Course, DocumentType, User, StudentProfile, FacultyProfile

from backend.auth_utils import hash_password
def init():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    roles = ["admin", "student", "assistant_professor", "professor", "hod", "dean", "director"]
    for r in roles:
        if not db.query(Role).filter(Role.name == r).first():
            db.add(Role(id=str(uuid.uuid4()), name=r))

    doc_types = [
        ("Bonafide", "Bonafide certificate"),
        ("Leave", "Leave application"),
        ("Internship", "Internship completion certificate"),
        ("Scholarship", "Scholarship application"),
        ("Transcript", "Academic transcript"),
        ("Character Certificate", "Character certificate"),
    ]
    for name, desc in doc_types:
        if not db.query(DocumentType).filter(DocumentType.name == name).first():
            db.add(DocumentType(id=str(uuid.uuid4()), name=name, description=desc))

    depts = [
        ("Computer Science", "CS"),
        ("Information Technology", "IT"),
        ("Electronics", "EC"),
        ("Mechanical", "ME"),
        ("Civil", "CE"),
        ("Electrical", "EE"),
    ]
    for name, code in depts:
        if not db.query(Department).filter(Department.name == name).first():
            db.add(Department(id=str(uuid.uuid4()), name=name, code=code))

    db.commit()

    dept_map = {d.name: d.id for d in db.query(Department).all()}
    courses = [
        ("B.Tech CS", "BTCS", "Computer Science"),
        ("B.Tech IT", "BTIT", "Information Technology"),
        ("B.Tech EC", "BTEC", "Electronics"),
        ("B.Tech ME", "BTME", "Mechanical"),
        ("B.Tech CE", "BTCE", "Civil"),
        ("B.Tech EE", "BTEE", "Electrical"),
    ]
    for name, code, dept_name in courses:
        if not db.query(Course).filter(Course.code == code).first():
            db.add(Course(id=str(uuid.uuid4()), name=name, code=code,
                          department_id=dept_map[dept_name], duration_years=4))
    db.commit()

    admin_role = db.query(Role).filter(Role.name == "admin").first()
    if not db.query(User).filter(User.email == "admin@academicia.edu").first():
        admin = User(
            id=str(uuid.uuid4()),
            role_id=admin_role.id,
            hashed_password=hash_password("admin123"),
            email="admin@academicia.edu",
            status="active"
        )
        db.add(admin)
        db.commit()

    db.close()
    print("Database initialized successfully")

if __name__ == "__main__":
    init()
