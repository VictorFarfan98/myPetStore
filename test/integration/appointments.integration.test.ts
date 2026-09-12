import { beforeAll, describe, expect, it } from "vitest";
import { signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

describe("RPC de citas contra PostgreSQL local", () => {
  it("crea una cita y acepta una cita solapada del mismo peluquero", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);

    const first = await client.rpc("citas_insertar", {
      p_mascota_id: current.pet.id,
      p_sucursal_id: current.branches.a.id,
      p_peluquero_id: current.groomer.id,
      p_servicio_id: current.services.primary.id,
      p_inicio_programado: "2030-02-10T15:00:00-06:00",
      p_origen: "presencial"
    });
    expect(first.error).toBeNull();
    expect(first.data).toEqual(expect.objectContaining({
      mascota_id: current.pet.id,
      sucursal_id: current.branches.a.id,
      peluquero_id: current.groomer.id,
      estado: "programada"
    }));

    const overlap = await client.rpc("citas_insertar", {
      p_mascota_id: current.pet.id,
      p_sucursal_id: current.branches.a.id,
      p_peluquero_id: current.groomer.id,
      p_servicio_id: current.services.primary.id,
      p_inicio_programado: "2030-02-10T15:30:00-06:00",
      p_origen: "presencial"
    });
    expect(overlap.error).toBeNull();
    expect(overlap.data).toEqual(expect.objectContaining({
      inicio_programado: "2030-02-10T21:30:00+00:00",
      fin_programado: "2030-02-10T22:30:00+00:00"
    }));
  });
});
