#!/usr/bin/env bash
# Legt einen Release der SmartFlow Preisampel an - MIT der ZIP, die HACS
# herunterlaedt (hacs.json: zip_release). GitHub zaehlt deren Downloads.
#
# Die Releases dieses Repositorys sind unveraenderlich: nach dem Veroeffentlichen
# laesst sich nichts mehr anhaengen. Deshalb entsteht der Release als Entwurf,
# die ZIP kommt dazu, und erst dann wird veroeffentlicht. Ein Release ohne ZIP
# waere ueber HACS nicht installierbar und liesse sich nicht mehr reparieren.
#
# Aufruf:  scripts/release.sh v2.1.4 "v2.1.4 – Titel" release-text.md
#          (Release-Text auch von stdin: "-" statt Datei)
# Probelauf ohne GitHub-Aenderung:  DRY_RUN=1 scripts/release.sh ...
set -euo pipefail

TAG=${1:?Tag fehlt, z. B. v2.1.4}
TITLE=${2:?Titel fehlt}
NOTES=${3:?Release-Text fehlt: Datei oder - fuer stdin}
DOMAIN=smartflow_preisampel
ZIP=$DOMAIN.zip
fail() { echo "FEHLER: $*" >&2; exit 1; }

cd "$(git rev-parse --show-toplevel)"
[ -z "$(git status --porcelain)" ] || fail "Arbeitskopie hat ungespeicherte Aenderungen"
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || fail "HEAD ist nicht origin/main - erst committen und pushen"
VER=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "custom_components/$DOMAIN/manifest.json")
[ "v$VER" = "$TAG" ] || fail "manifest.json hat Version $VER, Tag ist $TAG"
grep -q '"zip_release": *true' hacs.json || fail "hacs.json ohne zip_release"
grep -q "\"filename\": *\"$ZIP\"" hacs.json || fail "hacs.json: filename ist nicht $ZIP"
if [ "${DRY_RUN:-}" != 1 ] && gh release view "$TAG" >/dev/null 2>&1; then fail "Release $TAG gibt es schon"; fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
# autocrlf aus: Dateien genau wie im Repository (LF), auch unter Windows
git -c core.autocrlf=false archive --format=zip -o "$TMP/$ZIP" "HEAD:custom_components/$DOMAIN"
# erst in eine Variable: mit pipefail wuerde "unzip | grep -q" sonst faelschlich
# scheitern, weil grep nach dem ersten Treffer aufhoert und unzip abbricht
LISTING=$(unzip -l "$TMP/$ZIP")
grep -q ' manifest.json$' <<<"$LISTING" || fail "ZIP ohne manifest.json"
SHA=$(git rev-parse HEAD)

if [ "${DRY_RUN:-}" = 1 ]; then
  echo "Probelauf ok: $TAG auf ${SHA:0:7}, $ZIP $(wc -c < "$TMP/$ZIP") Bytes, Titel: $TITLE"
  exit 0
fi

gh release create "$TAG" "$TMP/$ZIP" --draft --target "$SHA" --title "$TITLE" --notes-file "$NOTES"
ASSETS=$(gh release view "$TAG" --json assets --jq '.assets[].name')
grep -qx "$ZIP" <<<"$ASSETS" \
  || fail "ZIP fehlt am Entwurf - NICHT veroeffentlicht, Entwurf bitte pruefen"
gh release edit "$TAG" --draft=false
echo "Veroeffentlicht: $TAG mit $ZIP"
