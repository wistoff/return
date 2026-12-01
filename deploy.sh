#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
umask 077

secrets=deploy-secrets
if [[ ! -e "$secrets" && ! -L "$secrets" ]]; then
  mkdir -m 700 "$secrets"
  openssl rand -hex 32 > "$secrets/admin-password"
  openssl rand -hex 32 > "$secrets/web-password"
  printf 'mongodb://return_web:%s@mongo:27017/return?authSource=return\n' \
    "$(<"$secrets/web-password")" > "$secrets/web-uri"
  printf 'uri: "mongodb://return_admin@127.0.0.1:27017/?authSource=admin"\npassword: "%s"\n' \
    "$(<"$secrets/admin-password")" > "$secrets/restore.yaml"
fi

for file in admin-password web-password web-uri restore.yaml; do
  if [[ ! -s "$secrets/$file" ]]; then
    printf 'Missing %s/%s; refusing to replace existing database credentials.\n' "$secrets" "$file" >&2
    exit 1
  fi
done
chmod 0700 "$secrets"
# The private parent controls host access; these two mounts must be readable by non-root containers.
chmod 0444 "$secrets/admin-password" "$secrets/web-uri"
chmod 0600 "$secrets/web-password" "$secrets/restore.yaml"

compose() {
  docker compose --env-file /dev/null -f compose.yaml -f compose.deploy.yaml "$@"
}

mongo_admin() {
  compose exec -T mongo mongosh --quiet --norc admin --eval "
    const fs = require('node:fs');
    const auth = db.auth('return_admin', fs.readFileSync('/run/secrets/mongo_admin_password', 'utf8').trim());
    if (auth !== 1 && auth.ok !== 1) quit(1);
    const target = db.getSiblingDB('return');
    $1" </dev/null
}

compose up -d --wait mongo </dev/null
ready=false
for _ in {1..30}; do
  if mongo_admin '' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 1
done
if [[ $ready != true ]]; then
  echo 'Could not authenticate to MongoDB with the deployment credentials.' >&2
  exit 1
fi

if [[ -f backups/return.archive.gz ]]; then
  count=$(mongo_admin 'print(target.returns.estimatedDocumentCount());')
  if [[ "$count" == 0 ]]; then
    compose exec -T mongo mongorestore --config=/run/secrets/mongo_restore_config \
      --stopOnError --gzip --archive --nsInclude='return.*' < backups/return.archive.gz
  else
    echo 'MongoDB already contains tracker data; skipping restore.'
  fi
fi

mongo_admin "
  if (!target.getUser('return_web')) {
    target.createUser({
      user: 'return_web',
      pwd: fs.readFileSync('/run/secrets/mongo_web_password', 'utf8').trim(),
      roles: [{role: 'read', db: 'return'}]
    });
  }"
compose up --build -d --wait </dev/null
