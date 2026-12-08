#!/usr/bin/env bash
# Runs the SQL tests against a THROWAWAY Postgres given in $TEST_DATABASE_URL (never production).
set -euo pipefail
: "${TEST_DATABASE_URL:?set TEST_DATABASE_URL to an empty test database}"
dir="$(cd "$(dirname "$0")/../.." && pwd)"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/tests/supabase_stub.sql"
for m in "$dir"/supabase/migrations/*.sql; do psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$m"; done
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/seed/creative_director_seed.sql"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/tests/creative_director_test.sql"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/tests/look_modes_test.sql"
