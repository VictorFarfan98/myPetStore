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
perl -0pi -e 's/(\[db\.(?:migrations|seed)\][^\[]*?enabled = )true/${1}false/gs' "$config_file"

cd "$repo_root"
SUPABASE_TELEMETRY_DISABLED=1 supabase start
SUPABASE_TELEMETRY_DISABLED=1 supabase db reset --local --no-seed --yes

docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < setup.sql
docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < rpc.sql
docker exec -i supabase_db_myPetStore psql -v ON_ERROR_STOP=1 -U postgres -d postgres -f - < supabase_storage.sql

restore_config
trap - EXIT
SUPABASE_TELEMETRY_DISABLED=1 supabase migration up --local

cp .env.example .env
status="$(SUPABASE_TELEMETRY_DISABLED=1 supabase status -o env)"

status_value() {
  printf '%s\n' "$status" | sed -n "s/^$1=//p" | tr -d '"'
}

api_url="$(status_value API_URL)"
publishable_key="$(status_value PUBLISHABLE_KEY)"
anon_key="$(status_value ANON_KEY)"
service_role_key="$(status_value SERVICE_ROLE_KEY)"

if [ -z "$api_url" ] || [ -z "$publishable_key" ] || [ -z "$anon_key" ] || [ -z "$service_role_key" ]; then
  echo "No se encontraron todas las credenciales locales en supabase status." >&2
  exit 1
fi

write_env_value() {
  local name="$1"
  local value="$2"
  ENV_NAME="$name" ENV_VALUE="$value" perl -0pi -e '
    my ($name, $value) = @ENV{qw(ENV_NAME ENV_VALUE)};
    s/^\Q$name\E=.*$/$name="$value"/m or die "No se encontró $name en .env\n";
  ' .env
}

write_env_value NEXT_PUBLIC_SUPABASE_URL "$api_url"
write_env_value NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY "$publishable_key"
write_env_value SUPABASE_TEST_URL "$api_url"
write_env_value SUPABASE_TEST_ANON_KEY "$anon_key"
write_env_value SUPABASE_TEST_SERVICE_ROLE_KEY "$service_role_key"
