#!/usr/bin/env bash
# Runs the SQL tests against a THROWAWAY Postgres given in $TEST_DATABASE_URL (never production).
set -euo pipefail
: "${TEST_DATABASE_URL:?set TEST_DATABASE_URL to an empty test database}"
dir="$(cd "$(dirname "$0")/../.." && pwd)"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/tests/supabase_stub.sql"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/migrations/20261208000001_creative_director.sql"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/seed/creative_director_seed.sql"
psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$dir/supabase/tests/creative_director_test.sql"
