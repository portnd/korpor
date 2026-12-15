#!/bin/sh
# Runs every minute on the server (cron). Moves the site to the commit on the `production`
# branch once GitHub Actions has tested it and published its image, and goes back by itself
# when the new version is unhealthy. The server pulls; GitHub holds no key to the server.
#
# Installed by hand, so a release cannot rewrite its own gatekeeper.
#   release.sh              one check
#   release.sh backup       database backup only
set -eu
umask 077

ROOT=${KORPOR_ROOT:-$HOME/korpor}
REPO=${KORPOR_REPO:-https://github.com/portnd/korpor.git}
IMAGE=${KORPOR_IMAGE:-ghcr.io/portnd/korpor}
cd "$ROOT"
mkdir -p backups docker-config
# An empty Docker config: the image is public and no other project's login is used.
export DOCKER_CONFIG="$ROOT/docker-config"
log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >> "$ROOT/release.log"; }
compose() { docker compose --env-file "$ROOT/.env" -f "$ROOT/compose.yaml" "$@"; }

exec 9> "$ROOT/.lock"
flock -n 9 || exit 0

backup() {
  file="backups/korpor-$(date -u +%Y%m%dT%H%M%SZ).dump"
  if compose exec -T korpor-postgres pg_dump -U korpor -Fc korpor > "$file.part" && [ -s "$file.part" ]; then
    mv "$file.part" "$file"
  else
    rm -f "$file.part"; log 'FAILED: backup'; return 1
  fi
  # Keep the newest 30.
  ls -1t backups/korpor-*.dump | tail -n +31 | xargs -r rm -f --
}
if [ "${1:-}" = backup ]; then backup && log 'backup done'; exit; fi

want=$(git ls-remote "$REPO" refs/heads/production 2>/dev/null | cut -f1) || exit 0
case $want in ''|*[!0-9a-f]*) exit 0 ;; esac
[ "${#want}" -eq 40 ] || exit 0
now=$(sed -n 's/^KORPOR_VERSION=//p' .env)
[ "$want" != "$now" ] || exit 0
[ "$want" != "$(cat .failed 2>/dev/null || true)" ] || exit 0
# No image yet means the tests are still running, or failed. Any other problem is worth a line.
if ! problem=$(docker pull -q "$IMAGE:$want" 2>&1); then
  case $problem in *'not found'*|*'manifest unknown'*) ;; *) log "pull failed, will retry: $problem" ;; esac
  exit 0
fi

log "release $want (was ${now:-nothing})"
switch() {
  sed -i "s/^KORPOR_VERSION=.*/KORPOR_VERSION=$1/" .env
  compose up -d --wait --wait-timeout 120 >> "$ROOT/release.log" 2>&1
}
if [ -n "$now" ]; then backup || exit 1; fi
if switch "$want"; then
  rm -f .failed
  log "live $want"
  docker images "$IMAGE" --format '{{.Tag}}' | grep -vxF -e "$want" -e "${now:-$want}" \
    | while read -r old; do docker rmi "$IMAGE:$old" > /dev/null 2>&1 || true; done
else
  echo "$want" > .failed
  compose logs --no-color --tail 50 korpor-web >> "$ROOT/release.log" 2>&1 || true
  log "FAILED $want"
  if [ -n "$now" ]; then switch "$now" && log "back on $now" || log "FAILED: $now did not come back"; fi
  exit 1
fi
