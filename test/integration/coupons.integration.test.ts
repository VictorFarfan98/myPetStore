import { beforeAll, describe, expect, it } from "vitest";
import { createLocalServiceClient, signInLocalUser } from "./clients";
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
      [current.coupons.wrongCustomer.id, "CUPON_CLIENTE_INVALIDO"],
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
    const service = createLocalServiceClient();
    const couponId = "00000000-0000-4000-8000-000000000206";
    const coupon = await service.from("cupones").insert({
      id: couponId,
      nombre: "Integration Concurrent Coupon",
      cliente_id: current.customer.id,
      servicio_id: current.services.primary.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2099-12-31",
      activo: true,
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: current.users.administrator.id
    }).select("id").single();
    expect(coupon.error).toBeNull();

    const firstRecordId = await createInProgressRecord(current, client, "2030-02-20T15:00:00-06:00");
    const secondRecordId = await createInProgressRecord(current, client, "2030-02-21T15:00:00-06:00");
    const before = await client.from("registros_servicio").select("id, estado, cupon_id, monto_final, monto_pagado").in("id", [firstRecordId, secondRecordId]);
    expect(before.error).toBeNull();

    const results = await Promise.all([
      client.rpc("registros_servicio_completar", completeArgs(current, firstRecordId, couponId)),
      client.rpc("registros_servicio_completar", completeArgs(current, secondRecordId, couponId))
    ]);
    expect(results.filter((result) => !result.error)).toHaveLength(1);
    expect(results.filter((result) => result.error?.code === "PE001")).toHaveLength(1);

    const couponAfter = await service.from("cupones").select("activo, canjeado_en").eq("id", couponId).single();
    expect(couponAfter.error).toBeNull();
    expect(couponAfter.data?.activo).toBe(false);
    expect(couponAfter.data?.canjeado_en).not.toBeNull();

    const after = await client.from("registros_servicio").select("id, estado, cupon_id, monto_final, monto_pagado").in("id", [firstRecordId, secondRecordId]);
    expect(after.error).toBeNull();
    expect(after.data?.filter((record) => record.estado === "completado")).toHaveLength(1);
    expect(after.data?.filter((record) => record.estado === "en_progreso")).toHaveLength(1);
    const failedRecord = after.data?.find((record) => record.estado === "en_progreso");
    const failedBefore = before.data?.find((record) => record.id === failedRecord?.id);
    expect(failedRecord).toEqual(failedBefore);
    expect(before.data?.map((record) => record.id).sort()).toEqual(after.data?.map((record) => record.id).sort());
  });
});
