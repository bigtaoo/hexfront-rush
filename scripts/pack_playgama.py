"""Zip dist-playgama/ into hexfront-playgama.zip for Playgama's developer console.

usage: python scripts/pack_playgama.py [dist dir] [zip file]

index.html sits at the archive's root, entries are files only (no directory entries) and paths
use '/'. Playgama's console rejected zips made by PowerShell's Compress-Archive (backslash paths:
the uploaded game reported "Bridge never initialized"), so the archive is written here instead.
After Potion Siege's scripts/pack_playgama.py.

The same files give the same zip, byte for byte (D688): entries carry a fixed date and fixed
permissions, not the disk's. Its sha256 is printed, so an uploaded archive can be told from another
of the same version, and a build made again compared with the one that was tested.
"""
import hashlib
import os
import sys
import zipfile

# the earliest date a zip can hold
DATE = (1980, 1, 1, 0, 0, 0)


def entry(name):
    """A file's header in the zip, with nothing in it of when or where the build was made."""
    e = zipfile.ZipInfo(name, DATE)
    e.compress_type = zipfile.ZIP_DEFLATED
    e.create_system = 3  # unix, on Windows too
    e.external_attr = 0o100644 << 16
    return e


def pack(src, out):
    if not os.path.isfile(os.path.join(src, "index.html")):
        sys.exit(f"{src}/index.html missing: run the Playgama build first")
    if not os.path.isfile(os.path.join(src, "playgama-bridge-config.json")):
        sys.exit(f"{src}/playgama-bridge-config.json missing")
    names = []
    for root, dirs, files in os.walk(src):
        dirs.sort()
        for f in sorted(files):
            # the web host's header rules (public/_headers), nothing to the portal
            if root == src and f == "_headers":
                continue
            path = os.path.join(root, f)
            names.append((path, os.path.relpath(path, src).replace(os.sep, "/")))
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for path, name in names:
            with open(path, "rb") as f:
                z.writestr(entry(name), f.read())
    with zipfile.ZipFile(out) as z:
        listed = z.namelist()
        assert "index.html" in listed and not any("\\" in n or n.endswith("/") for n in listed)
    size = os.path.getsize(out) / 2**20
    with open(out, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()
    print(f"{out}: {len(names)} files from {src}/, {size:.1f} MB")
    print(f"sha256 {sha}")


if __name__ == "__main__":
    pack(sys.argv[1] if len(sys.argv) > 1 else "dist-playgama", sys.argv[2] if len(sys.argv) > 2 else "../dist/hexfront-playgama.zip")
