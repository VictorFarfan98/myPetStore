import { beforeAll, describe, expect, it } from "vitest";
import { signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

async function createCompletedRecord(current: NonNullable<typeof fixture.current>, start: string) {
  const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);
  const appointment = await client.rpc("citas_insertar", {
    p_mascota_id: current.pet.id,
    p_servicio_id: current.services.primary.id,
    p_sucursal_id: current.branches.a.id,
    p_peluquero_id: current.groomer.id,
    p_inicio_programado: start,
    p_origen: "presencial"
  });
  expect(appointment.error).toBeNull();

  const record = await client.rpc("registros_servicio_iniciar", {
    p_cita_id: appointment.data.id,
    p_servicio_id: current.services.primary.id,
    p_peluquero_id: current.groomer.id,
    p_tamano_id: current.size.id,
    p_heridas_visibles: false,
    p_raspones: false,
    p_piel_irritada: false,
    p_costras: false,
    p_inflamacion: false,
    p_cojera: false,
    p_dolor_al_tocar: false,
    p_pulgas: false,
    p_garrapatas: false,
    p_piojos: false,
    p_observaciones_ingreso: "",
    p_firma_ingreso_url: "integration/signatures/payment-test.png",
    p_notas_servicio: ""
  });
  expect(record.error).toBeNull();

  const completed = await client.rpc("registros_servicio_completar", {
    p_registro_servicio_id: record.data.id,
    p_servicio_id: current.services.primary.id,
    p_peluquero_id: current.groomer.id,
    p_tamano_id: current.size.id,
    p_cupon_id: null,
    p_firma_entrega_url: "integration/signatures/payment-delivery.png",
    p_notas_servicio: "",
    p_calificacion_satisfaccion: null,
    p_comentario_satisfaccion: null,
    p_precio_base: "75.00",
    p_descuento_cupon: "0.00",
    p_monto_final: "75.00",
    p_monto_pagado: "75.00",
    p_pagos: [{ metodo_pago_id: 1, monto: "75.00" }]
  });
  expect(completed.error).toBeNull();
  return record.data.id;
}

describe("RPC de pagos contra PostgreSQL local", () => {
  it("reemplaza pagos con el total exacto del servicio", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);
    const recordId = await createCompletedRecord(current, "2030-03-01T15:00:00-06:00");

    const result = await client.rpc("pagos_reemplazar_lista", {
      p_registro_servicio_id: recordId,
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
    const recordId = await createCompletedRecord(current, "2030-03-02T15:00:00-06:00");

    const before = await client.from("pagos").select("id, monto").eq("registro_servicio_id", recordId).eq("activo", true);
    const result = await client.rpc("pagos_reemplazar_lista", {
      p_registro_servicio_id: recordId,
      p_pagos: [{ metodo_pago_id: 1, monto: "-1.00" }],
      p_motivo: null
    });
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PV001");
    expect(result.error?.message).toBe("PAGO_INVALIDO");

    const after = await client.from("pagos").select("id, monto").eq("registro_servicio_id", recordId).eq("activo", true);
    expect(before.error).toBeNull();
    expect(after.error).toBeNull();
    expect(after.data).toEqual(before.data);
  });
});
