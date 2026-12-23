#!/usr/bin/env python3
"""Join and verify encrypted ARC backup parts without reading any encryption key."""
import argparse, hashlib, json, pathlib, shutil

def verify(path, size, digest):
    if not path.is_file() or path.stat().st_size != size:
        raise SystemExit(f"Missing or incorrect size: {path.name}")
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != digest:
            raise SystemExit(f"SHA256 mismatch: {path.name}")

p = argparse.ArgumentParser()
p.add_argument("manifest")
p.add_argument("output")
a = p.parse_args()
manifest = pathlib.Path(a.manifest).resolve()
meta = json.loads(manifest.read_text())
out = pathlib.Path(a.output).resolve()
if out.exists():
    raise SystemExit("Choose a new output filename; existing data will not be overwritten.")
parts = meta["parts"]
for entry in parts:
    verify(manifest.parent / pathlib.Path(entry["name"]).name, entry["size"], entry["sha256"])
tmp = out.with_name(out.name + ".partial")
try:
    with tmp.open("xb") as target:
        for entry in parts:
            with (manifest.parent / pathlib.Path(entry["name"]).name).open("rb") as source:
                shutil.copyfileobj(source, target)
    verify(tmp, meta["bytes"], meta["sha256"])
    tmp.rename(out)
except BaseException:
    if tmp.exists():
        tmp.unlink()
    raise
print(f"Verified encrypted archive {out.name}: {meta['sha256']}")
