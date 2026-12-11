#!/usr/bin/env bash
# Requires Java 17, Android platform 34 and build-tools 34.0.0. No Gradle required.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK path}"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17 installation}"
TOOLS="$ANDROID_HOME/build-tools/34.0.0"
PLATFORM="$ANDROID_HOME/platforms/android-34/android.jar"
MODEL="${YASNO_MODEL:-$ROOT/android/model.tar.gz}"
KEYSTORE="${YASNO_KEYSTORE:-$HOME/.android/yasno-debug.keystore}"
STOREPASS="${YASNO_STOREPASS:-android}"
KEYALIAS="${YASNO_KEYALIAS:-yasno}"
KEYPASS="${YASNO_KEYPASS:-$STOREPASS}"
export PATH="$JAVA_HOME/bin:$PATH"
if [ ! -f "$MODEL" ]; then
  echo "Russian Vosk model not found. Set YASNO_MODEL to a vosk-browser compatible .tar.gz archive." >&2
  exit 1
fi
cd "$ROOT"
npm ci
npm run build
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/assets/www" "$TMP/classes" "$TMP/dex" "$(dirname "$KEYSTORE")"
cp -R dist/. "$TMP/assets/www/"
rm -f "$TMP/assets/www/yasno.apk"
cp "$MODEL" "$TMP/assets/www/bundled-model.bin"
cp android/MODEL-LICENSE.txt android/MODEL-NOTICE.txt "$TMP/assets/www/"
rm -f "$TMP/assets/www/yasno.apk.idsig"
"$TOOLS/aapt" package -f -0 bin -M android/app/src/main/AndroidManifest.xml -S android/app/src/main/res -A "$TMP/assets" -I "$PLATFORM" -F "$TMP/unsigned.apk"
find android/app/src/main/java -name '*.java' > "$TMP/sources.txt"
"$JAVA_HOME/bin/javac" -encoding UTF-8 --release 8 -classpath "$PLATFORM" -d "$TMP/classes" @"$TMP/sources.txt"
find "$TMP/classes" -name '*.class' > "$TMP/classes.txt"
"$TOOLS/d8" --min-api 26 --lib "$PLATFORM" --output "$TMP/dex" @"$TMP/classes.txt"
(cd "$TMP/dex" && zip -q "$TMP/unsigned.apk" classes.dex)
"$TOOLS/zipalign" -f 4 "$TMP/unsigned.apk" "$TMP/aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -storepass "$STOREPASS" -keypass "$KEYPASS" -alias "$KEYALIAS" -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Yasno development build,O=Yasno,C=RU' >/dev/null 2>&1
fi
"$TOOLS/apksigner" sign --v4-signing-enabled false --ks "$KEYSTORE" --ks-key-alias "$KEYALIAS" --ks-pass "pass:$STOREPASS" --key-pass "pass:$KEYPASS" --out "$ROOT/yasno.apk" "$TMP/aligned.apk"
"$TOOLS/apksigner" verify --verbose "$ROOT/yasno.apk"
cp "$ROOT/yasno.apk" "$ROOT/dist/yasno.apk"
echo "APK: $ROOT/yasno.apk"
