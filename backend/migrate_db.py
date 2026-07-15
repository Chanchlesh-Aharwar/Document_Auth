import psycopg2
import os

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:123@localhost:5432/academicia_docs")
conn = psycopg2.connect(DATABASE_URL)
cur = conn.cursor()

# Check if role_id already exists
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='role_id'")
if not cur.fetchone():
    cur.execute("ALTER TABLE users ADD COLUMN role_id VARCHAR")
    print("users.role_id column added")

# Check if status already exists
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='status'")
if not cur.fetchone():
    cur.execute("ALTER TABLE users ADD COLUMN status VARCHAR DEFAULT 'active'")
    print("users.status column added")

# Check if last_login already exists
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='last_login'")
if not cur.fetchone():
    cur.execute("ALTER TABLE users ADD COLUMN last_login TIMESTAMP")
    print("users.last_login column added")

# Map existing role values to role_id using roles table
cur.execute("SELECT id, email, role FROM users")
users = cur.fetchall()
for uid, email, role_name in users:
    if not role_name:
        continue
    cur.execute("SELECT id FROM roles WHERE name = %s", (role_name,))
    r = cur.fetchone()
    if r:
        role_id = r[0]
        cur.execute("UPDATE users SET role_id = %s WHERE id = %s", (role_id, uid))
        print(f"  Mapped user {email or uid} role '{role_name}' -> role_id {role_id}")

# Check for users with NULL role and assign default
cur.execute("SELECT id, email FROM users WHERE role_id IS NULL")
null_users = cur.fetchall()
for uid, email in null_users:
    cur.execute("SELECT id FROM roles WHERE name = 'student'")
    student_role = cur.fetchone()
    if student_role:
        cur.execute("UPDATE users SET role_id = %s WHERE id = %s", (student_role[0], uid))
        print(f"  Assigned default 'student' role to user {email or uid}")

# Make role_id NOT NULL after migration
cur.execute("ALTER TABLE users ALTER COLUMN role_id SET NOT NULL")
print("users.role_id set to NOT NULL")

# Check expiry_date in documents
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='documents' AND column_name='expiry_date'")
if not cur.fetchone():
    cur.execute("ALTER TABLE documents ADD COLUMN expiry_date TIMESTAMP")
    print("documents.expiry_date column added")

# Check archived in documents
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='documents' AND column_name='archived'")
if not cur.fetchone():
    cur.execute("ALTER TABLE documents ADD COLUMN archived BOOLEAN DEFAULT false")
    print("documents.archived column added")

conn.commit()
conn.close()
print("Migration complete!")
