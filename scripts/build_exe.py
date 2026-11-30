"""Standalone Windows .exe build script for Les Cartes Magiques.

Compiles the Vite + Capacitor web bundle into a single zero-dependency native
Windows executable (~42 MB) powered by Go + Edge WebView2, with custom .ico
resources and Per-Monitor V2 DPI awareness.
"""

import os
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile


STORED_EXTENSIONS: set[str] = {".mp4", ".mp3"}


def resolve_go_binary(custom_path: str | None = None) -> Path:
    """Resolve the Go compiler executable."""
    if custom_path:
        candidate = Path(custom_path)
        if candidate.is_file():
            return candidate.resolve()
        raise FileNotFoundError(f"Specified Go binary does not exist: {custom_path}")

    cmd = "go.exe" if sys.platform == "win32" else "go"
    found = shutil.which(cmd)
    if found:
        return Path(found).resolve()

    fallback = Path(r"C:\dev\Go\bin\go.exe")
    if fallback.is_file():
        return fallback.resolve()

    raise FileNotFoundError("CRITICAL: Go compiler executable not found in PATH.")


def resolve_npm_binary(custom_path: str | None = None) -> Path:
    """Resolve npm executable for building the web bundle."""
    if custom_path:
        candidate = Path(custom_path)
        if candidate.is_file():
            return candidate.resolve()
        raise FileNotFoundError(f"Specified npm binary does not exist: {custom_path}")

    cmds = ["npm.cmd", "npm"] if sys.platform == "win32" else ["npm"]
    for cmd in cmds:
        found = shutil.which(cmd)
        if found:
            return Path(found).resolve()

    raise FileNotFoundError("CRITICAL: npm executable not found in PATH.")


def pack_web_assets_zip(web_dir: Path, output_zip: Path) -> Path:
    """Package web_dir into a deterministic ZIP archive for Go //go:embed.

    Already-compressed media (.mp4, .mp3) use ZIP_STORED for instant zero-CPU
    random-access streaming, while text/font assets use level-9 Deflate.
    """
    if not web_dir.is_dir() or not (web_dir / "index.html").is_file():
        raise FileNotFoundError(f"Valid built web directory missing at: {web_dir}")

    output_zip.parent.mkdir(parents=True, exist_ok=True)
    if output_zip.is_file():
        output_zip.unlink()

    all_files = sorted(p for p in web_dir.rglob("*") if p.is_file())
    with zipfile.ZipFile(output_zip, mode="w") as zf:
        for file_path in all_files:
            rel_posix = file_path.relative_to(web_dir).as_posix()
            ext = file_path.suffix.lower()
            compression = (
                zipfile.ZIP_STORED if ext in STORED_EXTENSIONS else zipfile.ZIP_DEFLATED
            )
            compresslevel = None if compression == zipfile.ZIP_STORED else 9
            zf.write(file_path, arcname=rel_posix, compress_type=compression, compresslevel=compresslevel)

    if not output_zip.is_file() or output_zip.stat().st_size == 0:
        raise RuntimeError(f"Failed to create non-empty asset bundle at {output_zip}")

    return output_zip.resolve()


def compile_windows_resources(desktop_dir: Path, icon_path: Path, manifest_path: Path, go_bin: Path) -> Path:
    """Generate rsrc_windows_amd64.syso embedding the application icon and DPI manifest."""
    if not icon_path.is_file():
        raise FileNotFoundError(f"Icon file missing at {icon_path}")
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifest file missing at {manifest_path}")

    syso_path = desktop_dir / "rsrc_windows_amd64.syso"
    cmd = [
        str(go_bin),
        "run",
        "github.com/akavel/rsrc@v0.10.2",
        "-arch",
        "amd64",
        "-ico",
        str(icon_path),
        "-manifest",
        str(manifest_path),
        "-o",
        str(syso_path),
    ]
    res = subprocess.run(cmd, cwd=str(desktop_dir), capture_output=True, text=True, check=False)
    if res.returncode != 0 or not syso_path.is_file():
        raise RuntimeError(f"rsrc generation failed:\n{res.stderr}\n{res.stdout}")
    return syso_path


def build_windows_exe(project_dir: Path | None = None, output_exe: Path | None = None) -> Path:
    """Build the standalone Windows .exe and write it to dist/les_cartes_magiques.exe."""
    root = (project_dir or Path(__file__).resolve().parent.parent).resolve()
    go_bin = resolve_go_binary()
    npm_bin = resolve_npm_binary()

    # 1. Build Vite + synced assets into www/
    build_res = subprocess.run(
        [str(npm_bin), "run", "build"],
        cwd=str(root),
        capture_output=True,
        text=True,
        check=False,
    )
    if build_res.returncode != 0:
        raise RuntimeError(f"Web build failed:\n{build_res.stderr}\n{build_res.stdout}")

    # 2. Pack www/ into desktop/assets_bundle.zip
    desktop_dir = root / "desktop"
    bundle_zip = desktop_dir / "assets_bundle.zip"
    pack_web_assets_zip(root / "www", bundle_zip)

    # 3. Generate Windows icon + PerMonitorV2 DPI .syso resource
    icon_path = root / "assets" / "images" / "icons" / "app_icon.ico"
    manifest_path = desktop_dir / "app.manifest"
    syso_path = compile_windows_resources(desktop_dir, icon_path, manifest_path, go_bin)

    # 4. Compile standalone Windows GUI executable
    target_exe = (output_exe or (root / "dist" / "les_cartes_magiques.exe")).resolve()
    target_exe.parent.mkdir(parents=True, exist_ok=True)
    if target_exe.is_file():
        target_exe.unlink()

    env = os.environ.copy()
    env["GOOS"] = "windows"
    env["GOARCH"] = "amd64"
    env["CGO_ENABLED"] = "0"

    try:
        go_res = subprocess.run(
            [
                str(go_bin),
                "build",
                "-trimpath",
                "-ldflags=-H windowsgui -s -w",
                "-o",
                str(target_exe),
                ".",
            ],
            cwd=str(desktop_dir),
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )
        if go_res.returncode != 0 or not target_exe.is_file() or target_exe.stat().st_size == 0:
            raise RuntimeError(f"Go .exe build failed:\n{go_res.stderr}\n{go_res.stdout}")
    finally:
        # Clean up large temporary build intermediates
        if bundle_zip.is_file():
            bundle_zip.unlink()
        if syso_path.is_file():
            syso_path.unlink()

    size_mib = target_exe.stat().st_size / (1024 * 1024)
    size_mb = target_exe.stat().st_size / 1_000_000
    print(f"[INFO] Standalone Windows EXE: {target_exe} ({size_mib:.2f} MiB / {size_mb:.2f} MB)")
    return target_exe


if __name__ == "__main__":
    exe = build_windows_exe()
    print(f"Windows standalone executable successfully generated: {exe}")
