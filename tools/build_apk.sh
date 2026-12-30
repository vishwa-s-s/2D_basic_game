#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ANDROID_DIR="${ROOT_DIR}/android"
APP_MAIN="${ANDROID_DIR}/app/src/main"
BUILD_DIR="${ANDROID_DIR}/build/cli"
GEN_DIR="${BUILD_DIR}/gen"
CLASSES_DIR="${BUILD_DIR}/classes"
DEX_DIR="${BUILD_DIR}/dex"
KEYSTORE_DIR="${ANDROID_DIR}/keystore"
KEYSTORE="${KEYSTORE_DIR}/tiromart-release.keystore"
KEYSTORE_PASS="${TIRO_KEYSTORE_PASS:-tiromart-local-release-key}"
KEY_ALIAS="${TIRO_KEY_ALIAS:-tiromart}"
RELEASE_DIR="${ROOT_DIR}/release"
OUT_APK="${RELEASE_DIR}/TIRO-MART-3D-v1.0.0.apk"

ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${ANDROID_HOME}/build-tools/35.0.0"
ANDROID_JAR="${ANDROID_HOME}/platforms/android-35/android.jar"

AAPT2="${BUILD_TOOLS}/aapt2"
D8="${BUILD_TOOLS}/d8"
ZIPALIGN="${BUILD_TOOLS}/zipalign"
APKSIGNER="${BUILD_TOOLS}/apksigner"

for tool in "${AAPT2}" "${D8}" "${ZIPALIGN}" "${APKSIGNER}" javac keytool python3; do
  if ! command -v "${tool}" >/dev/null 2>&1 && [[ ! -x "${tool}" ]]; then
    echo "ERROR: Required tool not found: ${tool}" >&2
    exit 1
  fi
done
if [[ ! -f "${ANDROID_JAR}" ]]; then
  echo "ERROR: Android platform jar not found: ${ANDROID_JAR}" >&2
  exit 1
fi

echo "[1/7] Building web bundle (dist/)..."
if command -v bun >/dev/null 2>&1; then
  (cd "${ROOT_DIR}" && bun run build)
else
  (cd "${ROOT_DIR}" && npm run build)
fi

echo "[2/7] Generating fallback Android launcher icons..."
python3 "${ROOT_DIR}/tools/gen_android_icons.py"

echo "[3/7] Copying dist/ into android/app/src/main/assets/www/..."
WWW_DIR="${APP_MAIN}/assets/www"
rm -rf "${WWW_DIR}"
mkdir -p "${WWW_DIR}"
cp -R "${ROOT_DIR}/dist/." "${WWW_DIR}/"

echo "[4/7] Compiling and linking resources with aapt2..."
rm -rf "${BUILD_DIR}"
mkdir -p "${GEN_DIR}" "${CLASSES_DIR}" "${DEX_DIR}" "${RELEASE_DIR}"
"${AAPT2}" compile --dir "${APP_MAIN}/res" -o "${BUILD_DIR}/res.zip"
"${AAPT2}" link \
  -o "${BUILD_DIR}/unsigned.apk" \
  -I "${ANDROID_JAR}" \
  --manifest "${APP_MAIN}/AndroidManifest.xml" \
  --min-sdk-version 24 \
  --target-sdk-version 35 \
  --version-code 1 \
  --version-name "1.0.0" \
  --java "${GEN_DIR}" \
  -A "${APP_MAIN}/assets" \
  --auto-add-overlay \
  "${BUILD_DIR}/res.zip"

echo "[5/7] Compiling Java sources and dexing with d8..."
mapfile -t JAVA_FILES < <(find "${APP_MAIN}/java" "${GEN_DIR}" -name '*.java' | sort)
javac -encoding UTF-8 -Xlint:-options -source 11 -target 11 \
  -classpath "${ANDROID_JAR}" \
  -d "${CLASSES_DIR}" \
  "${JAVA_FILES[@]}"

mapfile -t CLASS_FILES < <(find "${CLASSES_DIR}" -name '*.class' | sort)
"${D8}" --release --lib "${ANDROID_JAR}" --min-api 24 --output "${DEX_DIR}" "${CLASS_FILES[@]}"

echo "[6/7] Packaging classes.dex and aligning APK..."
python3 - "${BUILD_DIR}/unsigned.apk" "${DEX_DIR}/classes.dex" <<'PY'
import sys, zipfile
apk_path, dex_path = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(apk_path, 'a', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    zf.write(dex_path, arcname='classes.dex')
PY

"${ZIPALIGN}" -p -f 4 "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/aligned.apk"

echo "[7/7] Signing and verifying APK..."
if [[ ! -f "${KEYSTORE}" ]]; then
  mkdir -p "${KEYSTORE_DIR}"
  keytool -genkeypair -noprompt \
    -keystore "${KEYSTORE}" \
    -alias "${KEY_ALIAS}" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "${KEYSTORE_PASS}" \
    -keypass "${KEYSTORE_PASS}" \
    -dname "CN=TIRO MART, OU=Games, O=TIRO MART, L=India, S=India, C=IN"
fi

"${APKSIGNER}" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --ks-pass "pass:${KEYSTORE_PASS}" \
  --key-pass "pass:${KEYSTORE_PASS}" \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --v4-signing-enabled false \
  --out "${OUT_APK}" \
  "${BUILD_DIR}/aligned.apk"

"${APKSIGNER}" verify --verbose "${OUT_APK}"
ls -lh "${OUT_APK}"
sha256sum "${OUT_APK}"
