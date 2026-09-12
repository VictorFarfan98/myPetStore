#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

status="$(SUPABASE_TELEMETRY_DISABLED=1 supabase status -o env)"
api_url="$(printf '%s\n' "$status" | sed -n 's/^API_URL=//p' | tr -d '"')"
service_role_key="$(printf '%s\n' "$status" | sed -n 's/^SERVICE_ROLE_KEY=//p' | tr -d '"')"

case "$api_url" in
  http://127.0.0.1:54321|http://localhost:54321) ;;
  *) echo "Este script solo puede ejecutarse contra Supabase local." >&2; exit 1 ;;
esac

if [ -z "$service_role_key" ]; then
  echo "No se encontró la clave service_role local. Ejecuta primero: supabase start" >&2
  exit 1
fi

LOCAL_ADMIN_USERNAME="${LOCAL_ADMIN_USERNAME:-admin}" \
LOCAL_ADMIN_PASSWORD="${LOCAL_ADMIN_PASSWORD:-LocalAdmin123!}" \
SUPABASE_SERVICE_ROLE_KEY="$service_role_key" \
node - "$api_url" <<'NODE'
const { createClient } = await import("@supabase/supabase-js");

const url = process.argv[2];
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const username = process.env.LOCAL_ADMIN_USERNAME;
const password = process.env.LOCAL_ADMIN_PASSWORD;
const email = username + "@mirandaspetboutique.com";

if (!/^[a-z0-9._-]+$/.test(username) || password.length < 8) {
  throw new Error("LOCAL_ADMIN_USERNAME o LOCAL_ADMIN_PASSWORD no son válidos.");
}

const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
const users = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (users.error) throw users.error;

let user = users.data.users.find((candidate) => candidate.email?.toLowerCase() === email);
if (user) {
  const updated = await supabase.auth.admin.updateUserById(user.id, {
    password,
    email_confirm: true
  });
  if (updated.error) throw updated.error;
  user = updated.data.user;
} else {
  const created = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true
  });
  if (created.error) throw created.error;
  user = created.data.user;
}

const profile = await supabase.from("usuarios").upsert({
  id: user.id,
  nombre: "Administrador local",
  nombre_usuario: username,
  telefono: null,
  rol: "administrador",
  alcance_acceso: "todas_las_sucursales",
  activo: true
}, { onConflict: "id" });
if (profile.error) throw profile.error;

console.log("Usuario local listo.\nUsuario: " + username + "\nContraseña: " + password);
NODE
