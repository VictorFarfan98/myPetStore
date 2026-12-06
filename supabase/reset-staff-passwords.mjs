import { appendFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const usage = "Uso: node supabase/reset-staff-passwords.mjs REFERENCIA_PROYECTO [--apply]";
const demoPassword = "mirandas2026";
const staffEmailPattern = /^([a-z0-9._-]+)@mirandaspetboutique\.com$/;
const staffIds = [
  "4c085d15-36c7-4e18-8459-e192a230786e",
  "76f30505-da4f-4b5a-9279-5b976c38cdea",
  "b77c305a-53f6-46cd-a908-77b523753bee",
  "5195d916-132e-4696-807d-4718ec392f71",
  "fa245ca0-c748-4849-845f-4c589dfe5393",
  "2555fdd9-b5f0-4133-ba24-0e92ab1eda80",
  "d556b8c2-1404-4768-bb46-82e5d18eeb99",
  "bd8c15fa-a384-4781-87f1-fde4e17accfc"
];

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { apply: { type: "boolean" }, help: { type: "boolean" } }
  });
  if (values.help) {
    console.log(usage);
    return;
  }

  const [projectRef] = positionals;
  if (positionals.length !== 1 || !/^[a-z0-9]{20}$/.test(projectRef)) {
    throw new Error(usage);
  }

  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secretKey?.startsWith("sb_secret_")) {
    throw new Error("Configura SUPABASE_SECRET_KEY con la clave secreta del proyecto.");
  }
  const url = `https://${projectRef}.supabase.co`;
  const supabase = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  console.log(`Proyecto ${url}`);

  const { data: profiles, error } = await supabase.from("usuarios")
    .select("id,nombre_usuario,rol,activo")
    .in("id", staffIds);
  if (error) throw new Error(`No se pudieron consultar los perfiles (${error.code || "sin código"}).`);

  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const targets = [];
  for (const id of staffIds) {
    const profile = profilesById.get(id);
    if (profile?.activo !== true) {
      console.log(`UID omitido: ${id} (${profile ? "perfil inactivo" : "sin perfil"}).`);
      continue;
    }
    const { data, error: authError } = await supabase.auth.admin.getUserById(id);
    const user = data?.user;
    if (authError || user?.id !== id) {
      throw new Error(`No se pudo confirmar la cuenta de Auth del UID ${id} (${authError?.code ?? "UID distinto"}).`);
    }
    const alias = staffEmailPattern.exec(user.email?.toLowerCase() ?? "")?.[1];
    if (!alias || profile.nombre_usuario.trim().toLowerCase() !== alias) {
      throw new Error(`Revisa el alias de la cuenta de Auth del UID ${id}.`);
    }
    targets.push({ id, username: alias, role: profile.rol });
  }

  if (!targets.length) throw new Error("No hay perfiles activos para restablecer.");
  console.table(targets.map(({ id, username, role }) => ({ uid: id, usuario: username, rol: role, perfil: "Activo" })));
  if (!values.apply) {
    console.log("Vista previa. Agrega --apply para restablecer las contraseñas de estas cuentas.");
    return;
  }

  const directory = await mkdtemp(join(tmpdir(), "mypetstore-password-reset-"));
  const resultsPath = join(directory, "results.jsonl");
  await writeFile(resultsPath, "", { flag: "wx", mode: 0o600 });
  console.log(`Resultados: ${resultsPath}`);

  for (const { id, username } of targets) {
    const { error } = await supabase.auth.admin.updateUserById(id, { password: demoPassword });
    const status = error ? "unconfirmed" : "updated";
    await appendFile(resultsPath, JSON.stringify({ id, username, status, code: error?.code }) + "\n", { flag: "a", flush: true });
    if (error) {
      console.error(`${username}: restablecimiento sin confirmar (${error.code ?? error.status ?? "sin código"}).`);
      process.exitCode = 1;
    } else {
      console.log(`${username}: contraseña actualizada.`);
    }
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : "El proceso se interrumpió.");
  process.exitCode = 1;
}
