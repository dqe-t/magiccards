"""Unit tests for the standalone Windows .exe builder (scripts/build_exe.py)."""

from pathlib import Path
import zipfile
import pytest

from scripts.build_exe import (
    pack_web_assets_zip,
    resolve_go_binary,
    resolve_npm_binary,
)


def test_resolve_binaries_happy_path() -> None:
    """Resolve Go and npm binaries on Windows."""
    go_bin = resolve_go_binary()
    assert go_bin.is_file()

    npm_bin = resolve_npm_binary()
    assert npm_bin.is_file()


def test_resolve_go_binary_invalid_path(tmp_path: Path) -> None:
    """Reject missing custom Go binary path."""
    with pytest.raises(FileNotFoundError, match="Specified Go binary does not exist"):
        resolve_go_binary(str(tmp_path / "missing_go.exe"))


def test_pack_web_assets_zip_compression_modes(tmp_path: Path) -> None:
    """Verify .mp4/.mp3 use ZIP_STORED while text/fonts use ZIP_DEFLATED."""
    web_dir = tmp_path / "www"
    web_dir.mkdir()
    (web_dir / "index.html").write_text("<html><body>ok</body></html>", encoding="utf-8")
    (web_dir / "assets").mkdir()
    (web_dir / "assets" / "clip.mp4").write_bytes(b"\x00\x00\x00\x18ftypmp42")
    (web_dir / "assets" / "voice.mp3").write_bytes(b"ID3dummy")

    out_zip = tmp_path / "bundle.zip"
    built = pack_web_assets_zip(web_dir, out_zip)
    assert built.is_file()

    with zipfile.ZipFile(built, "r") as zf:
        assert zf.getinfo("index.html").compress_type == zipfile.ZIP_DEFLATED
        assert zf.getinfo("assets/clip.mp4").compress_type == zipfile.ZIP_STORED
        assert zf.getinfo("assets/voice.mp3").compress_type == zipfile.ZIP_STORED


def test_pack_web_assets_zip_rejects_missing_index(tmp_path: Path) -> None:
    """Reject web directory missing index.html."""
    empty_dir = tmp_path / "empty_www"
    empty_dir.mkdir()
    with pytest.raises(FileNotFoundError, match="Valid built web directory missing"):
        pack_web_assets_zip(empty_dir, tmp_path / "out.zip")
