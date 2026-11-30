"""Android App Bundle (.aab) and APK build script for Les Cartes Magiques (Capacitor).

Automates environment checks, local release keystore provisioning, Vite + Capacitor
Android sync, Gradle release builds (bundleRelease + assembleRelease), and mirroring
the signed bundle into play_store_assets/.
"""

import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys


def resolve_android_sdk(custom_path: str | None = None) -> Path:
    """Resolve and validate the Android SDK directory path.

    Raises:
        FileNotFoundError: If Android SDK directory is missing or invalid.
    """
    if custom_path:
        candidate = Path(custom_path)
        if candidate.is_dir() and (candidate / "platforms").is_dir():
            return candidate.resolve()
        raise FileNotFoundError(f"Specified Android SDK directory is invalid: {custom_path}")

    candidates: list[Path] = []
    if os.environ.get("ANDROID_HOME"):
        candidates.append(Path(os.environ["ANDROID_HOME"]))
    if os.environ.get("ANDROID_SDK_ROOT"):
        candidates.append(Path(os.environ["ANDROID_SDK_ROOT"]))

    user_home = Path.home()
    candidates.append(user_home / "AppData" / "Local" / "Android" / "Sdk")

    for candidate in candidates:
        if candidate.is_dir() and (candidate / "platforms").is_dir():
            return candidate.resolve()

    raise FileNotFoundError(
        "CRITICAL: Android SDK directory not found. Please set ANDROID_HOME."
    )


def resolve_java_home(custom_path: str | None = None) -> Path:
    """Resolve and validate the Java SDK 17+ directory path.

    Raises:
        FileNotFoundError: If Java home directory or keytool binary is missing.
    """
    if custom_path:
        candidate = Path(custom_path)
        keytool_exe = candidate / "bin" / ("keytool.exe" if sys.platform == "win32" else "keytool")
        if candidate.is_dir() and keytool_exe.is_file():
            return candidate.resolve()
        raise FileNotFoundError(f"Specified Java home directory is invalid: {custom_path}")

    candidates: list[Path] = []
    if os.environ.get("JAVA_HOME"):
        candidates.append(Path(os.environ["JAVA_HOME"]))

    java_bin = shutil.which("java")
    if java_bin:
        candidates.append(Path(java_bin).resolve().parent.parent)

    candidates.append(Path(r"C:\Program Files\Microsoft\jdk-17.0.20.101-hotspot"))

    for candidate in candidates:
        keytool_exe = candidate / "bin" / ("keytool.exe" if sys.platform == "win32" else "keytool")
        if candidate.is_dir() and keytool_exe.is_file():
            return candidate.resolve()

    raise FileNotFoundError(
        "CRITICAL: JDK directory with keytool not found. Please set JAVA_HOME."
    )


def resolve_npm_binary(custom_path: str | None = None) -> Path:
    """Resolve npm executable path for building and syncing the Capacitor web app.

    Raises:
        FileNotFoundError: If npm binary is not found.
    """
    if custom_path:
        path = Path(custom_path)
        if path.is_file():
            return path.resolve()
        raise FileNotFoundError(f"Specified npm binary does not exist: {custom_path}")

    cmds = ["npm.cmd", "npm"] if sys.platform == "win32" else ["npm"]
    for cmd in cmds:
        found = shutil.which(cmd)
        if found:
            return Path(found).resolve()

    raise FileNotFoundError("CRITICAL: npm executable not found in PATH.")


def ensure_release_keystore(
    keystore_path: Path,
    alias: str,
    password: str,
    java_home: Path,
) -> Path:
    """Ensure release keystore exists, generating a 2048-bit RSA key if absent.

    Raises:
        ValueError: If alias or password is empty.
        RuntimeError: If keytool command fails.
    """
    if not alias:
        raise ValueError("CRITICAL: Keystore alias is required.")
    if not password:
        raise ValueError("CRITICAL: Keystore password is required.")

    if keystore_path.is_file() and keystore_path.stat().st_size > 0:
        return keystore_path.resolve()

    keystore_path.parent.mkdir(parents=True, exist_ok=True)
    keytool_bin = java_home / "bin" / ("keytool.exe" if sys.platform == "win32" else "keytool")

    cmd = [
        str(keytool_bin),
        "-genkeypair",
        "-v",
        "-keystore",
        str(keystore_path),
        "-alias",
        alias,
        "-keyalg",
        "RSA",
        "-keysize",
        "2048",
        "-validity",
        "10000",
        "-storepass",
        password,
        "-keypass",
        password,
        "-dname",
        "CN=Les Cartes Magiques, OU=Release, O=La Roulette Magique, L=Paris, ST=IDF, C=FR",
    ]

    res = subprocess.run(cmd, capture_output=True, text=True, check=False)
    if res.returncode != 0:
        raise RuntimeError(f"keytool failed:\n{res.stderr}\n{res.stdout}")

    return keystore_path.resolve()


def resolve_or_create_local_keystore_password(keystore_dir: Path) -> str:
    """Resolve keystore password from ANDROID_KEYSTORE_PASSWORD or gitignored local file."""
    env_pass = os.environ.get("ANDROID_KEYSTORE_PASSWORD", "").strip()
    if env_pass:
        return env_pass

    pass_file = keystore_dir / ".keystore_pass"
    if pass_file.is_file():
        saved = pass_file.read_text(encoding="utf-8").strip()
        if saved:
            return saved

    keystore_dir.mkdir(parents=True, exist_ok=True)
    generated = secrets.token_urlsafe(18)
    pass_file.write_text(generated, encoding="utf-8")
    return generated


def sync_capacitor_android(project_dir: Path, npm_bin: Path) -> None:
    """Build web bundle and sync assets into Capacitor Android project."""
    res = subprocess.run(
        [str(npm_bin), "run", "cap:sync"],
        cwd=str(project_dir),
        capture_output=True,
        text=True,
        check=False,
    )
    if res.returncode != 0:
        raise RuntimeError(
            f"Capacitor sync failed (code {res.returncode}):\n{res.stderr}\n{res.stdout}"
        )


def export_capacitor_android(
    project_dir: Path,
    output_aab: Path,
    output_apk: Path,
    java_home: Path,
    android_sdk: Path,
    keystore_path: Path,
    key_alias: str,
    keystore_password: str,
) -> tuple[Path, Path]:
    """Execute Gradle release build for Capacitor Android (.aab and .apk).

    Raises:
        RuntimeError: If Gradle fails or expected outputs are missing.
    """
    android_dir = project_dir / "android"
    gradlew = android_dir / ("gradlew.bat" if sys.platform == "win32" else "gradlew")
    if not gradlew.is_file():
        raise FileNotFoundError(f"Gradle wrapper missing at {gradlew}")

    output_aab.parent.mkdir(parents=True, exist_ok=True)
    output_apk.parent.mkdir(parents=True, exist_ok=True)
    if output_aab.is_file():
        output_aab.unlink()
    if output_apk.is_file():
        output_apk.unlink()

    env = os.environ.copy()
    env["ANDROID_HOME"] = str(android_sdk)
    env["ANDROID_SDK_ROOT"] = str(android_sdk)
    env["JAVA_HOME"] = str(java_home)
    env["ANDROID_KEYSTORE_PATH"] = str(keystore_path)
    env["ANDROID_KEYSTORE_PASSWORD"] = keystore_password
    env["ANDROID_KEY_ALIAS"] = key_alias
    env["ANDROID_KEY_PASSWORD"] = keystore_password
    env["PATH"] = f"{java_home / 'bin'}{os.pathsep}{env.get('PATH', '')}"

    cmd = [
        str(gradlew),
        "--no-daemon",
        "bundleRelease",
        "assembleRelease",
    ]

    proc = subprocess.run(cmd, cwd=str(android_dir), env=env, capture_output=True, text=True, check=False)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Capacitor Gradle release build failed (code {proc.returncode}):\n{proc.stderr}\n{proc.stdout}"
        )

    built_aab = android_dir / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"
    built_apk = android_dir / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"

    if not built_aab.is_file() or built_aab.stat().st_size == 0:
        raise RuntimeError(f"Expected AAB output missing at {built_aab}")
    if not built_apk.is_file() or built_apk.stat().st_size == 0:
        raise RuntimeError(f"Expected APK output missing at {built_apk}")

    shutil.copy2(built_aab, output_aab)
    shutil.copy2(built_apk, output_apk)
    return output_aab.resolve(), output_apk.resolve()


def mirror_to_play_store_assets(source_aab: Path, target_dir: Path) -> Path:
    """Mirror generated .aab into the play_store_assets/ folder.

    Raises:
        FileNotFoundError: If source_aab does not exist or is empty.
    """
    if not source_aab.is_file() or source_aab.stat().st_size == 0:
        raise FileNotFoundError(f"Cannot mirror missing or empty bundle: {source_aab}")

    target_dir.mkdir(parents=True, exist_ok=True)
    destination = target_dir / source_aab.name
    shutil.copy2(source_aab, destination)
    return destination.resolve()


def build_android_bundle() -> Path:
    """Orchestrate the full Capacitor Android AAB + APK build and staging pipeline."""
    project_dir = Path(__file__).resolve().parent.parent
    android_sdk = resolve_android_sdk()
    java_home = resolve_java_home()
    npm_bin = resolve_npm_binary()

    keystore_dir = project_dir / "output" / "keystores"
    keystore_path = keystore_dir / "capacitor_release.keystore"
    key_alias = os.environ.get("ANDROID_KEY_ALIAS", "cartes_magiques")
    keystore_password = resolve_or_create_local_keystore_password(keystore_dir)

    ensure_release_keystore(
        keystore_path=keystore_path,
        alias=key_alias,
        password=keystore_password,
        java_home=java_home,
    )

    sync_capacitor_android(project_dir=project_dir, npm_bin=npm_bin)

    output_aab = project_dir / "dist" / "les_cartes_magiques.aab"
    output_apk = project_dir / "dist" / "les_cartes_magiques.apk"
    export_capacitor_android(
        project_dir=project_dir,
        output_aab=output_aab,
        output_apk=output_apk,
        java_home=java_home,
        android_sdk=android_sdk,
        keystore_path=keystore_path,
        key_alias=key_alias,
        keystore_password=keystore_password,
    )

    play_store_dir = project_dir / "play_store_assets"
    staged_aab = mirror_to_play_store_assets(output_aab, play_store_dir)
    aab_mb = output_aab.stat().st_size / (1024 * 1024)
    apk_mb = output_apk.stat().st_size / (1024 * 1024)
    print(f"[INFO] Capacitor Release APK: {output_apk} ({apk_mb:.2f} MB)")
    print(f"[INFO] Capacitor Release AAB: {staged_aab} ({aab_mb:.2f} MB)")
    return staged_aab


if __name__ == "__main__":
    result = build_android_bundle()
    print(f"Android App Bundle successfully generated and staged: {result}")
