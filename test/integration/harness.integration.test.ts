import { beforeAll, describe, expect, it } from "vitest";
import { createLocalAnonClient, signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

describe("local Supabase integration harness", () => {
  it("creates deterministic fixtures and authenticates a local user", async () => {
    const current = fixture.current;
    expect(current).toBeDefined();

    const { client, userId } = await signInLocalUser(current!.users.administrator.email, FIXTURE_PASSWORD);
    expect(userId).toBe(current!.users.administrator.id);

    const { data, error } = await client.rpc("usuarios_obtener_perfil_actual");
    expect(error).toBeNull();
    expect(data).toEqual(expect.objectContaining({
      id: current!.users.administrator.id,
      rol: "administrador"
    }));

    await client.auth.signOut();
  });

  it("rejects anonymous RPC access", async () => {
    const { error } = await createLocalAnonClient().rpc("usuarios_obtener_perfil_actual");
    expect(error).not.toBeNull();
  });
});
