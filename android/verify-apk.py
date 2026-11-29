"""Check the Android signature and compare every APK entry with a release rebuild."""
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile

unsigned, signed = map(Path, sys.argv[1:])
tools = Path(os.environ["ANDROID_HOME"]) / "build-tools/35.0.0"
result = subprocess.check_output(
    [tools / "apksigner", "verify", "--verbose", "--print-certs", "--min-sdk-version", "24", signed],
    text=True,
)
cert = Path(__file__).with_name("signer.sha256").read_text().strip()
signers = re.findall(r"^Signer #\d+ certificate SHA-256 digest: ([a-f0-9]+)$", result, re.M)
schemes = [f"Verified using v{v} scheme (APK Signature Scheme v{v}): true" for v in (2, 3)]
if signers != [cert] or not all(line in result for line in schemes):
    sys.exit("Unexpected Android signer or signature scheme")
with ZipFile(unsigned) as built, ZipFile(signed) as published:
    entries = sorted(built.namelist())
    if entries != sorted(published.namelist()) or len(entries) != len(set(entries)):
        sys.exit("APK entry lists differ or contain duplicates")
    for name in entries:
        if built.read(name) != published.read(name):
            sys.exit("Rebuild differs in " + name)
print("APK SHA-256", hashlib.sha256(signed.read_bytes()).hexdigest())
