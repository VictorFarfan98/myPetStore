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

  it("rechaza identificadores, fechas, origen y servicios inválidos", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const base = {
      p_mascota_id: current.pet.id,
      p_sucursal_id: current.branches.a.id,
      p_peluquero_id: current.groomer.id,
      p_servicio_id: current.services.primary.id,
      p_inicio_programado: "2030-02-11T15:00:00-06:00",
      p_origen: "presencial"
    };

    const invalidPet = await client.rpc("citas_insertar", { ...base, p_mascota_id: 999999 });
    expect(invalidPet.data).toBeNull();
    expect(invalidPet.error?.code).toBe("PV001");
    expect(invalidPet.error?.message).toBe("MASCOTA_INACTIVA_O_INVALIDA");

    const inactiveService = await client.rpc("citas_insertar", { ...base, p_servicio_id: current.services.inactive.id });
    expect(inactiveService.data).toBeNull();
    expect(inactiveService.error?.code).toBe("PV001");
    expect(inactiveService.error?.message).toBe("SERVICIO_INACTIVO_O_INVALIDO");

    const invalidDate = await client.rpc("citas_insertar", { ...base, p_inicio_programado: null });
    expect(invalidDate.data).toBeNull();
    expect(invalidDate.error?.code).toBe("PV001");

    const invalidOrigin = await client.rpc("citas_insertar", { ...base, p_origen: "invalid" });
    expect(invalidOrigin.data).toBeNull();
    expect(invalidOrigin.error).not.toBeNull();
  });

  it("cancela una cita y conserva su registro de servicio", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);

    const result = await client.rpc("citas_cancelar", {
      p_cita_id: current.appointments.primary.id,
      p_motivo: "Prueba de cancelación"
    });
    expect(result.error).toBeNull();
    expect(result.data).toEqual(expect.objectContaining({ estado: "cancelada", id: current.appointments.primary.id }));

    const record = await client.from("registros_servicio").select("id, estado, activo").eq("id", current.records.inProgress.id).single();
    expect(record.error).toBeNull();
    expect(record.data).toEqual({ id: current.records.inProgress.id, estado: "en_progreso", activo: true });
  });
});
