#!/usr/bin/env bash
# Run before any package build: every version-bearing file must agree, and when
# a git tag name is passed (CI passes ${GITHUB_REF_NAME}) it must agree too.
#
#   ./scripts/check-versions.sh            # cross-check the files only
#   ./scripts/check-versions.sh v0.1.0     # also require tag == version
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."

# debian/changelog: "tux-asr (0.1.0-1) unstable; urgency=medium"
deb_full=$(sed -n '1s/^[^ ]* (\([^)]*\)).*/\1/p' debian/changelog)
deb_ver=${deb_full%-*}
deb_rel=${deb_full##*-}

# rpm/tux-asr.spec: Version: 0.1.0 / Release: 1%{?dist}
rpm_ver=$(sed -n 's/^Version:[[:space:]]*//p' rpm/tux-asr.spec)
rpm_rel=$(sed -n 's/^Release:[[:space:]]*//p' rpm/tux-asr.spec)
rpm_rel=${rpm_rel%%\%*}

# PKGBUILD: pkgver=0.1.0 / pkgrel=1
arch_ver=$(sed -n 's/^pkgver=//p' PKGBUILD)
arch_rel=$(sed -n 's/^pkgrel=//p' PKGBUILD)

printf 'debian/changelog : %s-%s\n' "$deb_ver" "$deb_rel"
printf 'rpm/tux-asr.spec : %s-%s\n' "$rpm_ver" "$rpm_rel"
printf 'PKGBUILD         : %s-%s\n' "$arch_ver" "$arch_rel"

fail=0
[ "$deb_ver" = "$rpm_ver" ] && [ "$deb_ver" = "$arch_ver" ] || {
  echo "ERROR: base versions disagree" >&2
  fail=1
}
[ "$deb_rel" = "$rpm_rel" ] && [ "$deb_rel" = "$arch_rel" ] || {
  echo "ERROR: release numbers disagree" >&2
  fail=1
}

tag="${1:-}"
if [ -n "$tag" ]; then
  case "$tag" in
    v*) ;;
    *) echo "not a release tag ($tag); cross-check only"; tag="" ;;
  esac
fi
if [ -n "$tag" ]; then
  tv=${tag#v}
  printf 'git tag          : %s\n' "$tv"
  if [ "$tv" != "$deb_ver" ] && [ "$tv" != "$deb_full" ]; then
    echo "ERROR: tag $tag does not match package version $deb_ver (or $deb_full)" >&2
    echo "       bump debian/changelog, rpm/tux-asr.spec and PKGBUILD before tagging" >&2
    fail=1
  fi
fi

exit "$fail"
