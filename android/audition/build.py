"""Build the standalone Android audition APK without any signing credentials."""
import os
from pathlib import Path
import subprocess
import tempfile
import zipfile

os.chdir(Path(__file__).resolve().parent)
exe = ".exe" if os.name == "nt" else ""
jdk = Path(os.environ["JAVA_HOME"]) / "bin"
if os.getenv("BUNS_ANDROID_TOOLS"):
    # Alternatively, use a flat directory of standalone SDK tools.
    tools = Path(os.environ["BUNS_ANDROID_TOOLS"])
    android = tools / "android.jar"
    d8 = tools / "d8.jar"
else:
    sdk = Path(os.environ["ANDROID_HOME"])
    tools = sdk / "build-tools" / os.getenv("BUNS_BUILD_TOOLS", "35.0.0")
    android = sdk / "platforms/android-35/android.jar"
    d8 = tools / "lib/d8.jar"


def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)


build = Path("build")
build.mkdir(exist_ok=True)
apk = build / "Buns-Taiko-Android-1.4.0-beta.1-unsigned.apk"
with tempfile.TemporaryDirectory(dir=build) as tmp:
    work = Path(tmp)
    classes = work / "classes"
    classes.mkdir()
    run(jdk / ("javac" + exe), "-encoding", "UTF-8", "-source", "8", "-target", "8",
        "-classpath", android, "-d", classes, "src/MainActivity.java")
    with zipfile.ZipFile(work / "test.jar", "w") as jar:
        for f in sorted(classes.rglob("*.class")):
            jar.write(f, f.relative_to(classes).as_posix())
    run(jdk / ("java" + exe), "-cp", d8, "com.android.tools.r8.D8", "--lib", android,
        "--min-api", "26", "--output", work / "dex.zip", work / "test.jar")
    aapt = tools / ("aapt2" + exe)
    run(aapt, "compile", "--dir", "res", "-o", work / "res.zip")
    run(aapt, "link", "-I", android, "-o", work / "app.apk", "--manifest",
        "AndroidManifest.xml", "-A", "game", work / "res.zip")
    with zipfile.ZipFile(work / "app.apk") as base, zipfile.ZipFile(work / "dex.zip") as dex, \
            zipfile.ZipFile(work / "with-dex.apk", "w") as package:
        for entry in base.infolist():
            package.writestr(entry.filename, base.read(entry), compress_type=entry.compress_type)
        package.writestr("classes.dex", dex.read("classes.dex"), compress_type=zipfile.ZIP_DEFLATED)
    align = tools / ("zipalign" + exe)
    run(align, "-f", "4", work / "with-dex.apk", apk)
    run(align, "-c", "4", apk)

with zipfile.ZipFile(apk) as package:
    for f in Path("game").rglob("*"):
        if f.is_file() and f.read_bytes() != package.read("assets/" + f.relative_to("game").as_posix()):
            raise ValueError(f"Packaged asset mismatch: {f}")
print(apk.resolve())
