#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
key_dir="${XDG_CONFIG_HOME:-$HOME/.config}/garage-vault-tv"
keystore="${GARAGE_VAULT_KEYSTORE:-$key_dir/release.p12}"
password="${GARAGE_VAULT_PASSWORD_FILE:-$key_dir/store-password}"
alias="${GARAGE_VAULT_KEY_ALIAS:-garage-vault-tv}"
version=$(node -p "require('./app/appinfo.json').version")
tools="$ANDROID_HOME/build-tools/35.0.0"
profile=${1:-z7x}
case "$profile" in
    z7x) build=android/build; flavor=z7x ;;
    tcl-65a400-pro) build=android/build/tcl-65a400-pro; flavor=tcl ;;
    android-tv) build=android/build/android-tv; flavor=universal ;;
    hisense-55v1kd-r) build=android/build/hisense-55v1kd-r; flavor=hisense ;;
    *) echo "Unknown Android TV profile: $profile" >&2; exit 2 ;;
esac
out="dist/garage-vault-tv_${version}_${profile}.apk"
unsigned="$build/outputs/apk/$flavor/release/GarageVaultTV-$flavor-release-unsigned.apk"
mkdir -p dist
stage=$(mktemp -d dist/.sign-XXXXXX)
trap 'rm -rf "$stage"' EXIT
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias "$alias" --ks-pass "file:$password" \
    --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false \
    --out "$stage/signed.apk" "$unsigned"
python3 android/verify-apk.py "$unsigned" "$stage/signed.apk"
mv "$stage/signed.apk" "$out"
echo "$out"
