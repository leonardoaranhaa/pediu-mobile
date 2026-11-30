#!/usr/bin/env bash
# Bring up a private copy of Pediu for QA in this container:
#   Postgres (database pediu_qa) -> API on :3000 -> web build on :8081,
# seeded with stores, products, couriers and order history.
#
# Nothing here talks to production. Every account, order and payment lives in
# the local database and disappears with the container.
#
#   bash scripts/qa-stack.sh          # start (or restart) everything
#   bash scripts/qa-stack.sh status   # show what is running
#   bash scripts/qa-stack.sh stop
#
# Output: .qa/world.json (seeded logins), .qa/logs/*.log
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
QA="$ROOT/.qa"
mkdir -p "$QA/logs" "$QA/shots" "$QA/reports"

DB_NAME=pediu_qa
export DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/$DB_NAME"
export NODE_ENV=development PORT=3000 PIX_PROVIDER=manual
export ADMIN_EMAILS="admin@pediu.local"
export ALLOWED_ORIGINS="http://localhost:8081,http://127.0.0.1:8081"
export EXPO_PUBLIC_API_BASE_URL="http://localhost:3000"
# A per-container secret; QA sessions never need it to match anything.
export JWT_SECRET="${JWT_SECRET:-$(cat "$QA/jwt" 2>/dev/null || (head -c 32 /dev/urandom | base64 | tee "$QA/jwt"))}"
export OBSERVABILITY_TOKEN="qa-local-observability"
# No AI key on purpose: the assistant and ad generator must fail gracefully.
unset OPENAI_API_KEY BUILT_IN_FORGE_API_KEY || true

stop_all() {
  pkill -f "tsx watch server/_core/index.ts" 2>/dev/null || true
  pkill -f "server/_core/index.ts" 2>/dev/null || true
  pkill -f "expo start" 2>/dev/null || true
}

wait_http() { # url seconds
  for _ in $(seq 1 "$2"); do
    curl -sf -o /dev/null --max-time 5 "$1" && return 0
    sleep 1
  done
  return 1
}

case "${1:-start}" in
  stop) stop_all; echo "stopped"; exit 0 ;;
  status)
    curl -sf -o /dev/null http://127.0.0.1:3000/api/readyz && echo "api: up" || echo "api: down"
    curl -sf -o /dev/null http://127.0.0.1:8081 && echo "web: up" || echo "web: down"
    [ -f "$QA/world.json" ] && echo "world: $QA/world.json" || echo "world: not seeded"
    exit 0 ;;
esac

echo "== Postgres"
if ! command -v psql >/dev/null || ! ls /usr/lib/postgresql/*/bin/postgres >/dev/null 2>&1; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq && apt-get install -y -qq postgresql >/dev/null
fi
service postgresql start >/dev/null
for _ in $(seq 1 20); do su postgres -c "pg_isready -q" && break; sleep 1; done
su postgres -c "psql -qc \"alter user postgres password 'postgres'\"" >/dev/null
su postgres -c "psql -qc 'drop database if exists $DB_NAME with (force)'" >/dev/null
su postgres -c "psql -qc 'create database $DB_NAME'" >/dev/null

echo "== Dependencies"
[ -d node_modules/.pnpm ] || pnpm install --frozen-lockfile > "$QA/logs/install.log" 2>&1
pnpm exec drizzle-kit migrate > "$QA/logs/migrate.log" 2>&1 || { tail -20 "$QA/logs/migrate.log"; exit 1; }

echo "== API :3000"
stop_all
sleep 1
(nohup pnpm dev:server > "$QA/logs/api.log" 2>&1 &)
wait_http http://127.0.0.1:3000/api/readyz 90 || { tail -30 "$QA/logs/api.log"; exit 1; }

echo "== Seed (stores, menus, couriers, order history)"
SIM_API_BASE_URL=http://127.0.0.1:3000 SIM_DATABASE_URL="$DATABASE_URL" \
  SIM_MERCHANTS=5 SIM_COURIERS=3 SIM_CUSTOMERS=6 SIM_MAX_ORDERS_PER_CUSTOMER=1 \
  SIM_DEADLINE_MS=240000 SIM_SEED=2026 SIM_REPORT="$QA/logs/seed-report.json" \
  pnpm -s simulate:usage > "$QA/logs/seed.log" 2>&1 || { tail -30 "$QA/logs/seed.log"; exit 1; }
node scripts/qa-world.mjs > "$QA/world.json"

echo "== Web build :8081"
(CI=1 nohup pnpm dev:metro > "$QA/logs/metro.log" 2>&1 &)
wait_http http://127.0.0.1:8081 180 || { tail -30 "$QA/logs/metro.log"; exit 1; }
# Compile the bundle once so the first screen a tester opens is not a 2-minute wait.
curl -s -o /dev/null --max-time 400 \
  "http://localhost:8081/node_modules/expo-router/entry.bundle?platform=web&dev=true&hot=false&lazy=true&transform.routerRoot=app" || true
if grep -q "Bundling failed" "$QA/logs/metro.log"; then
  # A fresh container sometimes fails the first bundle on a cold NativeWind cache:
  # restart Metro once with a clean cache before giving up.
  echo "   first bundle failed; retrying with a clean cache"
  pkill -f "expo start" 2>/dev/null || true
  sleep 2
  (CI=1 nohup pnpm dev:metro --clear > "$QA/logs/metro.log" 2>&1 &)
  wait_http http://127.0.0.1:8081 180 || { tail -30 "$QA/logs/metro.log"; exit 1; }
  curl -s -o /dev/null --max-time 400 \
    "http://localhost:8081/node_modules/expo-router/entry.bundle?platform=web&dev=true&hot=false&lazy=true&transform.routerRoot=app" || true
  if grep -q "Bundling failed" "$QA/logs/metro.log"; then grep -A15 "Bundling failed" "$QA/logs/metro.log" | head -30; exit 1; fi
fi

echo
echo "Pediu QA stack ready."
echo "  app:    http://localhost:8081   (open with qa/agents/lib.cjs)"
echo "  api:    http://localhost:3000"
echo "  logins: $QA/world.json"
