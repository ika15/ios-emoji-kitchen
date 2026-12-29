#!/usr/bin/env python3
"""Build a self-contained, offline web ZIP from the Vite production output."""
from __future__ import annotations

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
OUTPUT = ROOT / "releases" / "emoji-kitchen-web.zip"


def main() -> None:
    if not (DIST / "index.html").is_file():
        raise SystemExit("Run npm run build before packaging the web ZIP.")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(OUTPUT, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(DIST.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(DIST).as_posix())
        archive.write(ROOT / "Docs" / "WEB_LOCAL.md", "README.md")
        archive.write(ROOT / "LICENSE", "LICENSE")
        archive.write(ROOT / "Docs" / "INVESTIGACION.md", "Docs/INVESTIGACION.md")
        archive.write(ROOT / "scripts" / "serve_static.py", "serve.py")
        archive.writestr(
            "SOURCE.txt",
            "Código fuente: https://github.com/ika15/ios-emoji-kitchen\n"
            "Esta copia contiene el build autónomo y todos los recursos locales.\n",
        )
    print(f"Created {OUTPUT} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
