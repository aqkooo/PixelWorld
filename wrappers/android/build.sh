#!/usr/bin/env bash
# Builds and signs the APK without Gradle.
#   ANDROID_JAR=android-all.jar KEYS=/private/dir bash wrappers/android/build.sh out.apk
# Needs aapt, dalvik-exchange, zipalign, apksigner and a JDK. The signing key
# stays in $KEYS, outside the repository. Run `pnpm offline` first.
set -euo pipefail
cd "$(dirname "$0")"; OUT="${1:?output file}"
: "${ANDROID_JAR:?}" "${KEYS:?}"
T="$(mktemp -d)"; trap 'rm -r "$T"' EXIT
mkdir -p "$T/gen" "$T/classes" "$T/assets"; cp ../../dist/PixelWorld.html "$T/assets/"
aapt package -f -m -M AndroidManifest.xml -S res -I "$ANDROID_JAR" -J "$T/gen"
javac --release 8 -nowarn -Xlint:-options -encoding UTF-8 -cp "$ANDROID_JAR" -d "$T/classes" $(find "$T/gen" java -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
aapt package -f -M AndroidManifest.xml -S res -A "$T/assets" -I "$ANDROID_JAR" -F "$T/u.apk"
(cd "$T" && aapt add u.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/u.apk" "$T/a.apk"
mkdir -p "$KEYS"; [ -f "$KEYS/password.txt" ] || (umask 077; head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24 > "$KEYS/password.txt")
P="$KEYS/password.txt"
[ -f "$KEYS/release.keystore" ] || keytool -genkeypair -keystore "$KEYS/release.keystore" -storepass:file "$P" -keypass:file "$P" -alias pixelworld -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=PixelWorld" >/dev/null 2>&1
apksigner sign --ks "$KEYS/release.keystore" --ks-key-alias pixelworld --ks-pass file:"$P" --min-sdk-version 26 --v4-signing-enabled false --out "$OUT" "$T/a.apk"
apksigner verify --min-sdk-version 26 "$OUT"; ls -la "$OUT"
