#!/usr/bin/env bash
# Runs every migration, in order, on an empty Postgres + PostGIS
# database, then the behaviour tests.
#
#   DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres supabase/tests/run.sh
#
# The database is dropped and recreated, so point it at a throwaway
# server, never at Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."

: "${DATABASE_URL:?Set DATABASE_URL to a throwaway Postgres+PostGIS server}"
DB=redthread_test
ADMIN_URL="$DATABASE_URL"
TEST_URL="${DATABASE_URL%/*}/$DB"

psql "$ADMIN_URL" -qX -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"

export PGOPTIONS="-c client_min_messages=warning"
psql "$TEST_URL" -qX -v ON_ERROR_STOP=1 -f supabase/tests/supabase_stubs.sql
for f in supabase/migrations/*.sql; do
  echo "migrate: $f"
  psql "$TEST_URL" -qX -v ON_ERROR_STOP=1 -f "$f"
done
# Every migration must be safe to run twice.
for f in supabase/migrations/2026120*.sql supabase/migrations/2026121*.sql; do
  psql "$TEST_URL" -qX -v ON_ERROR_STOP=1 -f "$f" >/dev/null
done
PGOPTIONS="-c client_min_messages=notice" psql "$TEST_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/donor_lifecycle_test.sql
