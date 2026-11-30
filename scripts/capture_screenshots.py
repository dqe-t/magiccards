"""Automated multi-screen screenshot runner and markdown report generator (Capacitor/Web).

Generates high-resolution screenshots across 8 device form factors (desktop,
tablets, phones, phablet, ultrawide) using a headless Chromium/Edge browser
against the built Capacitor web app, and compiles an inspection markdown document.
"""

from dataclasses import dataclass
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import sys
import threading


@dataclass(frozen=True)
class DeviceFormat:
    device_id: str
    display_name: str
    resolution: str
    aspect_ratio: str
    dpi: int
    diag_inches: float
    description: str


@dataclass(frozen=True)
class ScreenType:
    screen_id: str
    title: str
    description: str


SUPPORTED_DEVICES: list[DeviceFormat] = [
    DeviceFormat(
        device_id="desktop_27in",
        display_name="27-inch Desktop Monitor",
        resolution="1920x1080",
        aspect_ratio="16:9",
        dpi=82,
        diag_inches=27.0,
        description="Standard 1080p desktop with physical card size ceiling.",
    ),
    DeviceFormat(
        device_id="tablet_10in",
        display_name="10.1-inch Android Tablet",
        resolution="1920x1200",
        aspect_ratio="16:10",
        dpi=224,
        diag_inches=10.1,
        description="Target family tablet display with 2-row letter configuration.",
    ),
    DeviceFormat(
        device_id="phone_6in",
        display_name="6.0-inch Smartphone",
        resolution="2340x1080",
        aspect_ratio="19.5:9",
        dpi=430,
        diag_inches=6.0,
        description="Modern tall aspect ratio smartphone in landscape orientation.",
    ),
    DeviceFormat(
        device_id="phone_7in",
        display_name="7.0-inch Large Phone / Phablet",
        resolution="2400x1080",
        aspect_ratio="20:9",
        dpi=375,
        diag_inches=7.0,
        description="Ultra-wide phone/foldable display with extended horizontal canvas.",
    ),
    DeviceFormat(
        device_id="tablet_ipad_11in",
        display_name="11.0-inch iPad / Tablet",
        resolution="2048x1536",
        aspect_ratio="4:3",
        dpi=264,
        diag_inches=11.0,
        description="Square-leaning tablet aspect ratio testing vertical margins.",
    ),
    DeviceFormat(
        device_id="laptop_15in",
        display_name="15.6-inch Laptop",
        resolution="1920x1080",
        aspect_ratio="16:9",
        dpi=141,
        diag_inches=15.6,
        description="Standard mid-size laptop display with moderate pixel density.",
    ),
    DeviceFormat(
        device_id="ultrawide_34in",
        display_name="34.0-inch Ultra-Wide Monitor",
        resolution="2560x1080",
        aspect_ratio="21:9",
        dpi=82,
        diag_inches=34.0,
        description="Panoramic 21:9 monitor testing extreme aspect ratio card distribution.",
    ),
    DeviceFormat(
        device_id="phone_compact_5in",
        display_name="5.0-inch Compact Phone",
        resolution="1280x720",
        aspect_ratio="16:9",
        dpi=294,
        diag_inches=5.0,
        description="Entry-level compact phone testing minimal viewport density.",
    ),
]

SCREEN_TYPES: list[ScreenType] = [
    ScreenType("01_main_menu", "Main Menu", "Main menu with title and primary actions."),
    ScreenType("02_config_screen", "Configuration Screen", "Profile management and symbol selector grid."),
    ScreenType("03_gameplay_3cards", "Gameplay (3 Cards)", "Active prompt with 3 dealt cards and star bar."),
    ScreenType("04_gameplay_5cards", "Gameplay (5 Cards)", "Maximum density round showing 5 simultaneous cards."),
    ScreenType("05_gameplay_solved", "Gameplay (Celebration)", "Correct answer feedback with rainbow card effects."),
    ScreenType("06_score_screen", "Score & Reward Screen", "Completed round showing 10 golden stars and animal award."),
]


def find_browser_executable() -> Path:
    """Locate a Chromium/Edge binary for headless screenshot capture."""
    for name in ("msedge.exe", "chrome.exe", "chromium", "google-chrome", "msedge"):
        found = shutil.which(name)
        if found:
            return Path(found).resolve()

    win_candidates = [
        Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
        Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
        Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
    ]
    for candidate in win_candidates:
        if candidate.is_file():
            return candidate.resolve()

    raise FileNotFoundError("CRITICAL: Headless browser executable (Edge/Chrome) not found.")


def build_headless_capture_command(
    browser_path: Path,
    url: str,
    output_png: Path,
    width: int,
    height: int,
) -> list[str]:
    """Construct headless browser CLI arguments with audio strictly muted."""
    return [
        str(browser_path),
        "--headless=new",
        "--disable-gpu",
        "--mute-audio",
        "--hide-scrollbars",
        f"--window-size={width},{height}",
        f"--screenshot={output_png}",
        url,
    ]


def run_browser_capture(
    browser_path: Path,
    web_dir: Path,
    output_dir: Path,
    devices: list[DeviceFormat],
    screens: list[ScreenType],
) -> None:
    """Serve web_dir locally and capture device screenshots silently."""
    if not browser_path.exists():
        raise FileNotFoundError(f"CRITICAL: Browser binary not found at '{browser_path}'.")
    if not web_dir.exists():
        raise FileNotFoundError(f"CRITICAL: Built web directory not found at '{web_dir}'.")

    handler = partial(SimpleHTTPRequestHandler, directory=str(web_dir))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        for dev in devices:
            w_str, h_str = dev.resolution.split("x")
            w, h = int(w_str), int(h_str)
            dev_folder = output_dir / dev.device_id
            dev_folder.mkdir(parents=True, exist_ok=True)
            for scr in screens:
                out_png = dev_folder / f"{scr.screen_id}.png"
                url = (
                    f"http://127.0.0.1:{port}/index.html"
                    f"?width={w}&height={h}&dpi={dev.dpi}&inches={dev.diag_inches}&muted=1&screen={scr.screen_id}"
                )
                cmd = build_headless_capture_command(browser_path, url, out_png, w, h)
                res = subprocess.run(cmd, capture_output=True, text=True, check=False)
                if res.returncode != 0:
                    raise RuntimeError(
                        f"Screenshot capture failed for {dev.device_id}/{scr.screen_id}:\n{res.stderr}"
                    )
    finally:
        server.shutdown()


def verify_screenshots(output_dir: Path, devices: list[DeviceFormat], screens: list[ScreenType]) -> list[Path]:
    """Verify all expected screenshot files exist and are non-empty."""
    if not output_dir.exists():
        raise FileNotFoundError(f"CRITICAL: Output directory does not exist: '{output_dir}'.")

    verified_files: list[Path] = []
    missing_files: list[str] = []

    for device in devices:
        device_folder = output_dir / device.device_id
        for screen in screens:
            file_path = device_folder / f"{screen.screen_id}.png"
            if not file_path.exists():
                missing_files.append(str(file_path))
            elif file_path.stat().st_size == 0:
                missing_files.append(f"{file_path} (empty file)")
            else:
                verified_files.append(file_path)

    if missing_files:
        raise FileNotFoundError(
            f"CRITICAL: {len(missing_files)} expected screenshot(s) were missing or empty:\n"
            + "\n".join(missing_files[:10])
        )

    return verified_files


def generate_markdown_report(
    output_dir: Path,
    devices: list[DeviceFormat],
    screens: list[ScreenType],
    report_path: Path,
) -> Path:
    """Generate master markdown report linking all screenshots organized by screen and device."""
    if not output_dir.exists():
        raise FileNotFoundError(f"CRITICAL: Output directory missing: '{output_dir}'.")

    report_path.parent.mkdir(parents=True, exist_ok=True)
    lines: list[str] = [
        "# 🎡 La Roulette Magique - Automated Multi-Screen Test Matrix",
        "",
        "> **Automated Layout & Visual Verification Report (Capacitor Web Runtime)**",
        f"> *Total Device Form Factors:* **{len(devices)}** | *Screens Evaluated:* **{len(screens)}** | *Total Screenshots:* **{len(devices) * len(screens)}**",
        "",
        "---",
        "",
        "## 📱 Evaluated Device Form Factors",
        "",
        "| Form Factor | Display Name | Resolution | Ratio | Screen Diagonal | Effective PPI | Target Behavior |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]

    for d in devices:
        lines.append(
            f"| `{d.device_id}` | **{d.display_name}** | `{d.resolution}` | `{d.aspect_ratio}` | `{d.diag_inches}\"` | `{d.dpi}` | {d.description} |"
        )

    lines.extend([
        "",
        "---",
        "",
        "## 📸 Comprehensive Visual Matrix",
        "",
    ])

    for screen in screens:
        lines.extend([
            f"### Screen: {screen.title} (`{screen.screen_id}`)",
            f"*{screen.description}*",
            "",
        ])

        for dev in devices:
            rel_image_path = f"screenshots/{dev.device_id}/{screen.screen_id}.png"
            lines.extend([
                f"#### {dev.display_name} (`{dev.resolution}` • `{dev.diag_inches}\"` • `{dev.aspect_ratio}`)",
                f"![{screen.title} - {dev.display_name}]({rel_image_path})",
                "",
            ])

        lines.append("---")
        lines.append("")

    report_path.write_text("\n".join(lines), encoding="utf-8")
    return report_path


def main() -> int:
    """CLI Entrypoint for screenshot automation."""
    project_root = Path(__file__).resolve().parent.parent
    web_dir = project_root / "www"
    output_dir = project_root / "output" / "screenshots"
    report_path = project_root / "output" / "device_screenshots_report.md"

    output_dir.mkdir(parents=True, exist_ok=True)
    browser_bin = find_browser_executable()

    print(f"[INFO] Using browser binary: {browser_bin}")
    run_browser_capture(browser_bin, web_dir, output_dir, SUPPORTED_DEVICES, SCREEN_TYPES)

    verified = verify_screenshots(output_dir, SUPPORTED_DEVICES, SCREEN_TYPES)
    print(f"[INFO] Verified {len(verified)} screenshots.")

    generate_markdown_report(output_dir, SUPPORTED_DEVICES, SCREEN_TYPES, report_path)
    print("[SUCCESS] All screenshots and report generated successfully.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
