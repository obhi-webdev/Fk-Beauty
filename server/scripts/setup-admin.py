import json
import subprocess
from getpass import getpass
from pathlib import Path

print("")
print("=== MOAS LANDING STUDIO ===")
print("=== CREATE SUPER ADMIN ===")
print("")

name = input("Admin Full Name: ").strip()
email = input("Admin Email: ").strip().lower()

if len(name) < 2:
    raise SystemExit("ERROR: Enter a valid name")

if "@" not in email:
    raise SystemExit("ERROR: Enter a valid email")

password = getpass("Admin Password (hidden): ")
confirm = getpass("Confirm Password (hidden): ")

if password != confirm:
    raise SystemExit("ERROR: Passwords do not match")

if len(password) < 12:
    raise SystemExit("ERROR: Password must be at least 12 characters")

if len(password.encode("utf-8")) > 72:
    raise SystemExit("ERROR: Password exceeds 72-byte limit")

server_dir = Path(__file__).resolve().parent.parent

result = subprocess.run(
    ["node", "scripts/create-admin.js"],
    cwd=server_dir,
    input=json.dumps({
        "name": name,
        "email": email,
        "password": password
    }),
    text=True
)

raise SystemExit(result.returncode)
