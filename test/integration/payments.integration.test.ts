import { beforeAll, describe, expect, it } from "vitest";
import { signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

describe("RPC de pagos contra PostgreSQL local", () => {
  it("reemplaza pagos con el total exacto del servicio", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);

    const result = await client.rpc("pagos_reemplazar_lista", {
      p_registro_servicio_id: current.records.completed.id,
      p_pagos: [
        { metodo_pago_id: 1, monto: "25.00" },
        { metodo_pago_id: 2, monto: "50.00" }
      ],
      p_motivo: "Prueba de total exacto"
    });
    expect(result.error).toBeNull();
    expect(result.data).toEqual(expect.objectContaining({
      registro_servicio: expect.objectContaining({ monto_pagado: 75 }),
      pagos: expect.arrayContaining([
        expect.objectContaining({ metodo_pago_id: 1, monto: 25 }),
        expect.objectContaining({ metodo_pago_id: 2, monto: 50 })
      ])
    }));
  });

  it("rechaza montos negativos sin desactivar el pago vigente", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);

    const before = await client.from("pagos").select("id, monto").eq("registro_servicio_id", current.records.completed.id).eq("activo", true);
    const result = await client.rpc("pagos_reemplazar_lista", {
      p_registro_servicio_id: current.records.completed.id,
      p_pagos: [{ metodo_pago_id: 1, monto: "-1.00" }],
      p_motivo: null
    });
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PV001");
    expect(result.error?.message).toBe("PAGO_INVALIDO");

    const after = await client.from("pagos").select("id, monto").eq("registro_servicio_id", current.records.completed.id).eq("activo", true);
    expect(before.error).toBeNull();
    expect(after.error).toBeNull();
    expect(after.data).toEqual(before.data);
  });
});
