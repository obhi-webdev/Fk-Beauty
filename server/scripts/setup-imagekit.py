from pathlib import Path
from urllib.parse import urlparse
from datetime import datetime
import getpass
import os
import re
import shutil

env = Path(".env")

if not env.exists():
    raise SystemExit("ERROR: Server .env file missing")

print("=== IMAGEKIT SECURE CONFIGURATION ===")
print("")

endpoint = input("ImageKit URL Endpoint: ").strip()
public_key = input("ImageKit Public Key: ").strip()
private_key = getpass.getpass(
    "ImageKit Private Key (hidden): "
).strip()

parsed = urlparse(endpoint)

if (
    parsed.scheme != "https"
    or not parsed.hostname
    or parsed.username
    or parsed.password
    or parsed.query
    or parsed.fragment
):
    raise SystemExit("ERROR: Invalid HTTPS URL endpoint")

if not public_key.startswith("public_"):
    raise SystemExit("ERROR: Invalid public key format")

if not private_key.startswith("private_"):
    raise SystemExit("ERROR: Invalid private key format")

if any(
    not re.fullmatch(r"[A-Za-z0-9_+/=-]+", key)
    for key in [public_key, private_key]
):
    raise SystemExit("ERROR: Invalid key characters")

backup = Path("../.runtime/backups/secrets")
backup.mkdir(parents=True, exist_ok=True)
os.chmod(backup, 0o700)

backup_file = backup / (
    f"server-env-{datetime.now():%Y%m%d-%H%M%S}"
)

shutil.copy2(env, backup_file)
os.chmod(backup_file, 0o600)

settings = {
    "IMAGEKIT_URL_ENDPOINT": endpoint.rstrip("/"),
    "IMAGEKIT_PUBLIC_KEY": public_key,
    "IMAGEKIT_PRIVATE_KEY": private_key,
    "IMAGEKIT_FOLDER": "/moas-landing-studio",
}

lines = env.read_text().splitlines()

lines = [
    line for line in lines
    if not any(
        re.match(
            rf"^\s*(?:export\s+)?{key}\s*=",
            line
        )
        for key in settings
    )
]

lines.append("")
lines.append("# ImageKit Media Configuration")

for key, value in settings.items():
    lines.append(f'{key}="{value}"')

temp = Path(".env.imagekit.tmp")

try:
    fd = os.open(
        temp,
        os.O_WRONLY | os.O_CREAT | os.O_TRUNC,
        0o600
    )

    with os.fdopen(fd, "w") as file:
        file.write("\n".join(lines) + "\n")

    os.chmod(temp, 0o600)
    os.replace(temp, env)

finally:
    if temp.exists():
        temp.unlink()

example = Path(".env.example")
example_text = (
    example.read_text()
    if example.exists()
    else ""
)

for key in settings:
    if not re.search(
        rf"^{key}=",
        example_text,
        re.MULTILINE
    ):
        example_text += f"\n{key}=\n"

example.write_text(example_text)

print("")
print("PASS: URL endpoint configured")
print("PASS: Public key configured")
print("PASS: Private key securely stored")
print("PASS: Dedicated media folder configured")
print("PASS: Existing environment preserved")
print("=== IMAGEKIT CONFIGURATION COMPLETE ===")
