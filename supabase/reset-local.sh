#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
config_file="$repo_root/supabase/config.toml"
config_backup="$(mktemp)"

restore_config() {
  cp "$config_backup" "$config_file"
  rm -f "$config_backup"
}

trap restore_config EXIT

cp "$config_file" "$config_backup"
perl -0pi -e 's/(\[db\.migrations\].*?enabled = )true/${1}false/s' "$config_file"

cd "$repo_root"
SUPABASE_TELEMETRY_DISABLED=1 supabase start
SUPABASE_TELEMETRY_DISABLED=1 supabase db reset --local --no-seed --yes

docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < setup.sql
docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < rpc.sql
docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < supabase_storage.sql

restore_config
trap - EXIT
SUPABASE_TELEMETRY_DISABLED=1 supabase migration up --local
