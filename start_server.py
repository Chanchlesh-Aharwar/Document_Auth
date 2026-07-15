import os, sys, subprocess
os.environ['DATABASE_URL'] = 'postgresql://postgres:123@localhost:5432/academicia_docs'
os.environ['SECRET_KEY'] = 'supersecretkey'
os.environ['VERIFICATION_BASE_URL'] = 'http://127.0.0.1:8000'
os.environ['VERIFICATION_PATH'] = 'verify'
os.environ['CORS_ORIGINS'] = 'http://localhost:3000'
proc = subprocess.Popen([sys.executable, '-m', 'uvicorn', 'backend.app:app', '--host', '0.0.0.0', '--port', '8000'])
print(f'Backend started (PID {proc.pid})')
