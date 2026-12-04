import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.test.local")) process.loadEnvFile(".env.test.local");

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);
const LOCAL_API_PORT = "54321";

function readLocalStatus() {
  const output = execFileSync("supabase", ["status", "-o", "env"], {
    encoding: "utf8",
    env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" }
  });
  const values: Record<string, string> = {};

  for (const line of output.split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2].replace(/^"|"$/g, "");
  }

  return values;
}

function readLocalConfig() {
  const status = readLocalStatus();
  const url = process.env.SUPABASE_TEST_URL ?? status.API_URL;
  const anonKey = process.env.SUPABASE_TEST_ANON_KEY ?? status.ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_TEST_SERVICE_ROLE_KEY ?? status.SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error("Local Supabase status must provide API_URL, ANON_KEY, and SERVICE_ROLE_KEY.");
  }

  const parsedUrl = new URL(url);
  if (parsedUrl.protocol !== "http:" || !LOCAL_HOSTS.has(parsedUrl.hostname) || parsedUrl.port !== LOCAL_API_PORT) {
    throw new Error(`Integration tests require local Supabase at http://127.0.0.1:${LOCAL_API_PORT}.`);
  }

  return { url, anonKey, serviceRoleKey };
}

let config: ReturnType<typeof readLocalConfig> | undefined;
let clientSequence = 0;

function getLocalConfig() {
  return (config ??= readLocalConfig());
}

function createLocalClient(key: string) {
  const { url } = getLocalConfig();
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
      storageKey: `integration-auth-${++clientSequence}`
    }
  });
}

export function createLocalAnonClient() {
  return createLocalClient(getLocalConfig().anonKey);
}

export function createLocalServiceClient() {
  return createLocalClient(getLocalConfig().serviceRoleKey);
}

export async function signInLocalUser(email: string, password: string) {
  const client = createLocalAnonClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Local Auth sign-in failed for ${email}: ${error.message}`);
  if (!data.user) throw new Error(`Local Auth sign-in returned no user for ${email}.`);
  return { client, userId: data.user.id };
}
