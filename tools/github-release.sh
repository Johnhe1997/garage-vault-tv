#!/usr/bin/env bash
# GitHub Actions runs verify on main with read access and publish on a checked tag.
set -euo pipefail
mode=${1:-}
export RELEASE_TAG=${2:-}
[[ "$mode" == verify || "$mode" == publish ]] || { echo 'Expected verify or publish' >&2; exit 2; }
[[ "$RELEASE_TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Expected vX.Y.Z' >&2; exit 2; }
: "${GH_REPO:?Set GH_REPO to owner/repository}"
file="garage-vault-tv_${RELEASE_TAG#v}_all.ipk"
ipk="dist/$file"
repo="repos/$GH_REPO"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# A successful empty query means the next version has not been published yet.
# Authentication and network failures remain errors.
release_id=$(gh api --paginate "$repo/releases?per_page=100" | jq -r --arg tag "$RELEASE_TAG" '.[] | select(.tag_name == $tag) | .id')
if [[ -z "$release_id" && "$mode" == verify ]]; then
    echo "$RELEASE_TAG has no release yet. Its tag workflow publishes the IPK."
    exit 0
fi

if [[ "$mode" == publish ]]; then
    remote_tag=$(gh api "$repo/git/ref/tags/$RELEASE_TAG" --jq .object.sha)
    [[ "$remote_tag" == "$(git rev-parse "refs/tags/$RELEASE_TAG")" ]] || { echo 'Remote tag changed' >&2; exit 1; }
    echo "Verified annotated tag $RELEASE_TAG $remote_tag at $(git rev-parse HEAD)"
    if [[ -z "$release_id" ]]; then
        git for-each-ref --format='%(contents)' "refs/tags/$RELEASE_TAG" > "$tmp/notes"
        gh release create "$RELEASE_TAG" --draft --verify-tag --notes-file "$tmp/notes" --title "车房宝库 TV 版 · Garage Vault TV $RELEASE_TAG"
        release_id=$(gh release view "$RELEASE_TAG" --json databaseId --jq .databaseId)
    fi
fi

release="$repo/releases/$release_id"
gh api "$release" > "$tmp/release.json"
draft=$(jq -r .draft "$tmp/release.json")
if [[ "$mode" == verify && "$draft" == true ]]; then
    echo "$RELEASE_TAG is a draft. The tag workflow verifies the asset before publishing it."
    exit 0
fi
jq -e --arg tag "$RELEASE_TAG" '.tag_name == $tag and (.prerelease == false)' "$tmp/release.json" >/dev/null

verify_asset() {
    local artifact=$1 expected_digest=${2:-} asset_name asset_id
    asset_name=$(basename "$artifact")
    asset_id=$(gh api "$release/assets" | jq -r --arg name "$asset_name" '.[] | select(.name == $name) | .id')
    if [[ -z "$asset_id" && "$mode" == publish ]]; then
        gh release upload "$RELEASE_TAG" "$artifact"
        asset_id=$(gh api "$release/assets" | jq -r --arg name "$asset_name" '.[] | select(.name == $name) | .id')
    fi
    [[ -n "$asset_id" ]] || { echo "Release is missing $asset_name" >&2; exit 1; }
    gh api -H 'Accept: application/octet-stream' "$repo/releases/assets/$asset_id" > "$tmp/download"
    if [[ -n "$expected_digest" ]]; then
        echo "$expected_digest  $tmp/download" | sha256sum -c -
    else
        cmp "$artifact" "$tmp/download"
        sha256sum "$artifact"
    fi
}
verify_asset "$ipk"
verify_asset "dist/garage-vault-tv_${RELEASE_TAG#v}_android-tv.apk"
verify_asset "dist/garage-vault-tv_${RELEASE_TAG#v}_hisense-55v1kd-r.apk"
verify_asset "dist/garage-vault-tv_${RELEASE_TAG#v}_z7x.apk"
verify_asset "dist/garage-vault-tv_${RELEASE_TAG#v}_tcl-65a400-pro.apk"
if [[ -f samsung/build.cjs ]]; then
    widget="garage-vault-tv_${RELEASE_TAG#v}_samsung-q60r_unsigned.wgt"
    expected=$(sed -nE 's/^v[0-9.]+ Samsung Q60R WGT \(unsigned\) · SHA-256 `([0-9a-f]{64})`$/\1/p' README.md)
    [[ "$expected" =~ ^[0-9a-f]{64}$ ]] || { echo 'Missing Samsung WGT checksum' >&2; exit 1; }
    if [[ "$mode" == publish ]]; then
        node samsung/build.cjs "$tmp"
        echo "$expected  $tmp/$widget" | sha256sum -c -
        verify_asset "$tmp/$widget"
    else
        verify_asset "$tmp/$widget" "$expected"
    fi
fi

if [[ "$mode" == publish ]]; then
    main_version=$(gh api -H 'Accept: application/vnd.github.raw+json' "$repo/contents/app/appinfo.json?ref=main" | jq -er .version)
    latest=false
    if [[ "v$main_version" == "$RELEASE_TAG" ]]; then latest=true; fi
    if [[ "$draft" == true ]]; then
        gh release edit "$RELEASE_TAG" --draft=false "--latest=$latest"
    fi
    if [[ "$latest" == true && "$(gh api "$repo/releases/latest" --jq .tag_name)" != "$RELEASE_TAG" ]]; then
        gh release edit "$RELEASE_TAG" --latest
        [[ "$(gh api "$repo/releases/latest" --jq .tag_name)" == "$RELEASE_TAG" ]] || { echo 'Latest release does not match main' >&2; exit 1; }
    fi
fi
gh api "$release" --jq 'select(.draft == false) | .html_url' | grep -E '^https://github\.com/'
