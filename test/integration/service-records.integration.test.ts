import { beforeAll, describe, expect, it } from "vitest";
import { createLocalServiceClient, signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

function recordArgs(current: NonNullable<typeof fixture.current>, appointmentId: number) {
  return {
    p_cita_id: appointmentId,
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
    p_firma_ingreso_url: "integration/signatures/intake-test.png",
    p_notas_servicio: ""
  };
}

function completeArgs(current: NonNullable<typeof fixture.current>, recordId: number) {
  return {
    p_registro_servicio_id: recordId,
    p_servicio_id: current.services.primary.id,
    p_peluquero_id: current.groomer.id,
    p_tamano_id: current.size.id,
    p_cupon_id: null,
    p_firma_entrega_url: "integration/signatures/delivery-test.png",
    p_notas_servicio: "",
    p_calificacion_satisfaccion: null,
    p_comentario_satisfaccion: null,
    p_precio_base: "75.00",
    p_descuento_cupon: "0.00",
    p_monto_final: "75.00",
    p_monto_pagado: "75.00",
    p_pagos: [{ metodo_pago_id: 1, monto: "74.99" }],
  };
}

describe("RPC de registros de servicio contra PostgreSQL local", () => {
  it("rechaza el segundo registro de la misma cita y conserva el estado", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);

    const result = await client.rpc("registros_servicio_insertar", recordArgs(current, current.appointments.primary.id));
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PC001");
    expect(result.error?.message).toBe("CITA_YA_TIENE_REGISTRO_SERVICIO");

    const record = await client.from("registros_servicio").select("id, estado, firma_entrega_url").eq("id", current.records.inProgress.id).single();
    expect(record.error).toBeNull();
    expect(record.data).toEqual(expect.objectContaining({ id: current.records.inProgress.id, estado: "en_progreso", firma_entrega_url: null }));
  });

  it("valida el total de pagos al completar y revierte el intento", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const beforeRecord = await client.from("registros_servicio").select("*").eq("id", current.records.inProgress.id).single();
    const beforeAppointment = await client.from("citas").select("*").eq("id", current.appointments.primary.id).single();
    const beforePayments = await client.from("pagos").select("*").eq("registro_servicio_id", current.records.inProgress.id);
    const beforeAudits = await client.from("auditorias").select("*").eq("entidad_id", String(current.records.inProgress.id));
    expect(beforeRecord.error).toBeNull();
    expect(beforeAppointment.error).toBeNull();
    expect(beforePayments.error).toBeNull();
    expect(beforeAudits.error).toBeNull();

    const result = await client.rpc("registros_servicio_completar", completeArgs(current, current.records.inProgress.id));
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PV001");
    expect(result.error?.message).toBe("TOTAL_PAGOS_INVALIDO");

    const record = await client.from("registros_servicio").select("*").eq("id", current.records.inProgress.id).single();
    expect(record.error).toBeNull();
    expect(record.data).toEqual(beforeRecord.data);

    const appointment = await client.from("citas").select("*").eq("id", current.appointments.primary.id).single();
    const payments = await client.from("pagos").select("*").eq("registro_servicio_id", current.records.inProgress.id);
    const audits = await client.from("auditorias").select("*").eq("entidad_id", String(current.records.inProgress.id));
    expect(appointment.error).toBeNull();
    expect(payments.error).toBeNull();
    expect(audits.error).toBeNull();
    expect(appointment.data).toEqual(beforeAppointment.data);
    expect(payments.data).toEqual(beforePayments.data);
    expect(audits.data).toEqual(beforeAudits.data);
  });

  it("rechaza una firma de entrega inválida sin cambiar la hoja", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const before = await client.from("registros_servicio").select("*").eq("id", current.records.inProgress.id).single();

    const result = await client.rpc("registros_servicio_completar", {
      ...completeArgs(current, current.records.inProgress.id),
      p_firma_entrega_url: "",
      p_pagos: [{ metodo_pago_id: 1, monto: "75.00" }]
    });
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PV001");

    const after = await client.from("registros_servicio").select("*").eq("id", current.records.inProgress.id).single();
    expect(after.error).toBeNull();
    expect(after.data).toEqual(before.data);
  });

  it("exige fotos cuando la configuración las marca como obligatorias", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const service = createLocalServiceClient();
    const enabled = await service.from("configuracion_sistema").update({ foto_antes_requerida: true, foto_despues_requerida: true }).eq("id", 1);
    expect(enabled.error).toBeNull();

    try {
      const result = await client.rpc("registros_servicio_completar", {
        ...completeArgs(current, current.records.inProgress.id),
        p_pagos: [{ metodo_pago_id: 1, monto: "75.00" }]
      });
      expect(result.data).toBeNull();
      expect(result.error?.code).toBe("PV001");
      expect(result.error?.message).toBe("FOTO_INGRESO_REQUERIDA");
    } finally {
      const disabled = await service.from("configuracion_sistema").update({ foto_antes_requerida: false, foto_despues_requerida: false }).eq("id", 1);
      expect(disabled.error).toBeNull();
    }
  });

  it("impide editar un registro completado a un encargado", async () => {
    const current = fixture.current!;
    const { client } = await signInLocalUser(current.users.manager.email, FIXTURE_PASSWORD);
    const result = await client.rpc("registros_servicio_fotos_agregar", {
      p_registro_servicio_id: current.records.completed.id,
      p_fotos_ingreso: [current.storagePaths[0]],
      p_fotos_egreso: []
    });
    expect(result.data).toBeNull();
    expect(result.error?.code).toBe("PA001");
    expect(result.error?.message).toBe("SOLO_ADMIN_PUEDE_EDITAR_COMPLETADO");
  });
});
