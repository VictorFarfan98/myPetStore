import { beforeAll, describe, expect, it } from "vitest";
import { signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

function completeArgs(current: NonNullable<typeof fixture.current>, recordId: number, couponId: string | null) {
  return {
    p_registro_servicio_id: recordId,
    p_servicio_id: current.services.primary.id,
    p_peluquero_id: current.groomer.id,
    p_tamano_id: current.size.id,
    p_cupon_id: couponId,
    p_firma_entrega_url: "integration/signatures/coupon-delivery.png",
    p_notas_servicio: "",
    p_calificacion_satisfaccion: null,
    p_comentario_satisfaccion: null,
    p_precio_base: "75.00",
    p_descuento_cupon: couponId ? "7.50" : "0.00",
    p_monto_final: couponId ? "67.50" : "75.00",
    p_monto_pagado: couponId ? "67.50" : "75.00",
    p_pagos: [{ metodo_pago_id: 1, monto: couponId ? "67.50" : "75.00" }],
  };
}

async function createInProgressRecord(current: NonNullable<typeof fixture.current>, client: Awaited<ReturnType<typeof signInLocalUser>>["client"], start: string) {
  const appointment = await client.rpc("citas_insertar", {
    p_mascota_id: current.pet.id,
    p_sucursal_id: current.branches.a.id,
    p_peluquero_id: current.groomer.id,
    p_servicio_id: current.services.primary.id,
    p_inicio_programado: start,
    p_origen: "presencial"
  });
  expect(appointment.error).toBeNull();
  expect(appointment.data).not.toBeNull();

  const record = await client.rpc("registros_servicio_iniciar", {
    p_cita_id: appointment.data!.id,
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
    p_firma_ingreso_url: "integration/signatures/coupon-intake.png",
    p_notas_servicio: ""
  });
  expect(record.error).toBeNull();
  return record.data.id as number;
}

describe("RPC de cupones contra PostgreSQL local", () => {
  it("aplica elegibilidad, vencimiento y canje de un cupón de uso único", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);
    const recordId = await createInProgressRecord(current, client, "2030-02-10T15:00:00-06:00");

    for (const [couponId, message] of [
      [current.coupons.expired.id, "CUPON_VENCIDO"],
      [current.coupons.wrongService.id, "CUPON_SERVICIO_INVALIDO"],
      [current.coupons.redeemed.id, "CUPON_INACTIVO"]
    ] as const) {
      const result = await client.rpc("registros_servicio_completar", completeArgs(current, recordId, couponId));
      expect(result.data).toBeNull();
      expect(result.error?.code).toBe("PE001");
      expect(result.error?.message).toBe(message);
    }

    const completed = await client.rpc("registros_servicio_completar", completeArgs(current, recordId, current.coupons.valid.id));
    expect(completed.error).toBeNull();
    expect(completed.data).toEqual(expect.objectContaining({
      registro_servicio: expect.objectContaining({ estado: "completado", descuento_cupon: 7.5, monto_final: 67.5, monto_pagado: 67.5 })
    }));

    const coupon = await client.from("cupones").select("activo, canjeado_en").eq("id", current.coupons.valid.id).single();
    expect(coupon.error).toBeNull();
    expect(coupon.data?.activo).toBe(false);
    expect(coupon.data?.canjeado_en).not.toBeNull();
  });

  it("rechaza la redención repetida del mismo cupón y revierte el segundo servicio", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.administrator.email, FIXTURE_PASSWORD);
    const recordId = await createInProgressRecord(current, client, "2030-02-20T15:00:00-06:00");
    const beforeRecord = await client.from("registros_servicio").select("estado, cupon_id, monto_final, monto_pagado").eq("id", recordId).single();
    expect(beforeRecord.error).toBeNull();

    const result = await client.rpc("registros_servicio_completar", completeArgs(current, recordId, current.coupons.valid.id));
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PE001");
    expect(result.error?.message).toBe("CUPON_INACTIVO");

    const record = await client.from("registros_servicio").select("estado, cupon_id, monto_final, monto_pagado").eq("id", recordId).single();
    expect(record.error).toBeNull();
    expect(record.data).toEqual(beforeRecord.data);
  });
});
