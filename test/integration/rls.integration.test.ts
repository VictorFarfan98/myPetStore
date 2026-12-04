import { beforeAll, describe, expect, it } from "vitest";
import { createLocalAnonClient, signInLocalUser } from "./clients";
import { createIntegrationFixtures, FIXTURE_PASSWORD, FIXTURE_USERS } from "./fixtures";

const fixture = { current: undefined as Awaited<ReturnType<typeof createIntegrationFixtures>> | undefined };
const range = {
  p_fecha_desde: "2029-01-01T00:00:00-06:00",
  p_fecha_hasta: "2031-01-01T00:00:00-06:00"
};

beforeAll(async () => {
  fixture.current = await createIntegrationFixtures();
});

async function signIn(role: keyof typeof FIXTURE_USERS) {
  const user = fixture.current!.users[role];
  return signInLocalUser(user.email, FIXTURE_PASSWORD);
}

async function expectDenied(client: Awaited<ReturnType<typeof signInLocalUser>>["client"], functionName: string, args: Record<string, unknown>, code: string, message: string) {
  const { data, error } = await client.rpc(functionName, args);
  expect(data).toBeNull();
  expect(error?.code).toBe(code);
  expect(error?.message).toBe(message);
}

async function expectErrorCode(client: Awaited<ReturnType<typeof signInLocalUser>>["client"], functionName: string, args: Record<string, unknown>, code: string) {
  const { data, error } = await client.rpc(functionName, args);
  expect(data).toBeNull();
  expect(error?.code).toBe(code);
}

function ids(data: unknown) {
  const rows = Array.isArray(data) ? data : ((data as { datos?: unknown })?.datos ?? []);
  return Array.isArray(rows) ? rows.map((row) => Number((row as { id?: number; sucursal_id?: number }).id ?? (row as { sucursal_id?: number }).sucursal_id)) : [];
}

describe("autenticación y permisos RPC con RLS local", () => {
  it("rechaza RPCs anónimas y no expone filas protegidas", async () => {
    const client = createLocalAnonClient();
    const { data, error } = await client.rpc("usuarios_obtener_perfil_actual");

    expect(data).toBeNull();
    expect(error).not.toBeNull();

    const rows = await client.from("citas").select("id").eq("id", fixture.current!.appointments.crossBranch.id);
    expect(rows.data).toBeNull();
    expect(rows.error).not.toBeNull();
  });

  it("rechaza a un usuario autenticado pero inactivo", async () => {
    const { client } = await signIn("inactive");

    await expectDenied(client, "usuarios_obtener_perfil_actual", {}, "PA001", "USUARIO_INACTIVO");
    await expectDenied(client, "citas_obtener_agenda", { p_sucursal_id: null, ...range }, "PA001", "USUARIO_INACTIVO");
    await expectDenied(client, "registros_servicio_listar", { p_limite: null, p_offset: 0, p_sucursal_id: null }, "PA001", "USUARIO_INACTIVO");
  });

  it("cubre lecturas de catálogo y administración por rol", async () => {
    const current = fixture.current!;
    const administrator = await signIn("administrator");
    const owner = await signIn("owner");
    const manager = await signIn("manager");
    const groomer = await signIn("groomer");
    const driver = await signIn("driver");

    for (const session of [administrator, owner, manager, groomer, driver]) {
      const services = await session.client.rpc("servicios_listar", { p_limite: null, p_offset: 0 });
      expect(services.error).toBeNull();
      expect(ids(services.data)).toContain(current.services.primary.id);
      expect(ids(services.data)).not.toContain(current.services.inactive.id);
    }

    for (const [session, name] of [[administrator, "Integration Admin Service"], [owner, "Integration Owner Service"]] as const) {
      const createdService = await session.client.rpc("servicios_insertar", {
        p_nombre: name,
        p_intervalo_recordatorio_dias: 7,
        p_duracion_minutos: 30,
        p_es_adicional: false,
        p_precio: null,
        p_activo: true
      });
      expect(createdService.error).toBeNull();
      expect(createdService.data).not.toBeNull();
    }

    for (const session of [manager, groomer, driver]) {
      await expectDenied(
        session.client,
        "servicios_insertar",
        {
          p_nombre: "Integration Unauthorized Service",
          p_intervalo_recordatorio_dias: 7,
          p_duracion_minutos: 30,
          p_es_adicional: false,
          p_precio: null,
          p_activo: true
        },
        "PA001",
        "USUARIO_NO_AUTORIZADO"
      );
    }

    for (const session of [administrator, owner]) {
      const users = await session.client.rpc("usuarios_listar_todos", { p_limite: null, p_offset: 0 });
      expect(users.error).toBeNull();
      const branches = await session.client.rpc("sucursales_listar_todos", { p_limite: null, p_offset: 0 });
      expect(branches.error).toBeNull();
      const reports = await session.client.rpc("reportes_sucursales_obtener");
      expect(reports.error).toBeNull();
    }

    await expectDenied(manager.client, "usuarios_listar_todos", { p_limite: null, p_offset: 0 }, "PA001", "USUARIO_NO_AUTORIZADO");
    await expectDenied(manager.client, "sucursales_listar_todos", { p_limite: null, p_offset: 0 }, "PA001", "USUARIO_NO_AUTORIZADO");
  });

  it("oculta entidades inactivas en listados operativos", async () => {
    const current = fixture.current!;
    const { client } = await signIn("manager");

    const customers = await client.rpc("clientes_listar", { p_limite: null, p_offset: 0 });
    expect(customers.error).toBeNull();
    expect(ids(customers.data)).not.toContain(current.inactiveCustomer.id);

    const pets = await client.rpc("mascotas_listar", { p_limite: null, p_offset: 0 });
    expect(pets.error).toBeNull();
    expect(ids(pets.data)).not.toContain(current.inactivePet.id);

    const services = await client.rpc("servicios_listar", { p_limite: null, p_offset: 0 });
    expect(services.error).toBeNull();
    expect(ids(services.data)).not.toContain(current.services.inactive.id);

    const appointments = await client.rpc("citas_obtener_agenda", { p_sucursal_id: current.branches.a.id, ...range });
    expect(appointments.error).toBeNull();
    expect(ids(appointments.data)).not.toContain(current.appointments.inactive.id);
  });

  it("aplica permisos por rol y sucursal", async () => {
    const current = fixture.current!;
    const administrator = await signIn("administrator");
    const owner = await signIn("owner");
    const manager = await signIn("manager");
    const groomer = await signIn("groomer");
    const driver = await signIn("driver");

    for (const session of [administrator, owner]) {
      const agenda = await session.client.rpc("citas_obtener_agenda", { p_sucursal_id: null, ...range });
      expect(agenda.error).toBeNull();
      expect(ids(agenda.data)).toEqual(expect.arrayContaining([
        current.appointments.primary.id,
        current.appointments.otherBranch.id
      ]));

      const records = await session.client.rpc("registros_servicio_listar", { p_limite: null, p_offset: 0, p_sucursal_id: null });
      expect(records.error).toBeNull();
      expect(ids(records.data)).toEqual(expect.arrayContaining([
        current.records.inProgress.id,
        current.records.crossBranch.id,
        current.records.otherBranch.id
      ]));
    }

    const managerAgenda = await manager.client.rpc("citas_obtener_agenda", { p_sucursal_id: null, ...range });
    expect(managerAgenda.error).toBeNull();
    expect(ids(managerAgenda.data)).toEqual(expect.arrayContaining([current.appointments.primary.id]));
    expect(ids(managerAgenda.data)).not.toContain(current.appointments.crossBranch.id);
    expect(ids(managerAgenda.data)).not.toContain(current.appointments.otherBranch.id);
    await expectDenied(
      manager.client,
      "citas_obtener_agenda",
      { p_sucursal_id: current.branches.b.id, ...range },
      "PA001",
      "SUCURSAL_NO_AUTORIZADA"
    );

    const managerRecords = await manager.client.rpc("registros_servicio_listar", {
      p_limite: null,
      p_offset: 0,
      p_sucursal_id: null
    });
    expect(managerRecords.error).toBeNull();
    expect(ids(managerRecords.data)).toEqual(expect.arrayContaining([current.records.inProgress.id]));
    expect(ids(managerRecords.data)).not.toContain(current.records.crossBranch.id);
    expect(ids(managerRecords.data)).not.toContain(current.records.otherBranch.id);

    const managerPayments = await manager.client.rpc("pagos_listar", { p_limite: null, p_offset: 0 });
    expect(managerPayments.error).toBeNull();
    expect(ids(managerPayments.data)).toContain(current.payments.completed.id);
    expect(ids(managerPayments.data)).not.toContain(current.payments.crossBranch.id);
    expect(ids(managerPayments.data)).not.toContain(current.payments.otherBranch.id);

    const administratorPayments = await administrator.client.rpc("pagos_listar", { p_limite: null, p_offset: 0 });
    expect(administratorPayments.error).toBeNull();
    expect(ids(administratorPayments.data)).toContain(current.payments.completed.id);

    const groomerPayments = await groomer.client.rpc("pagos_listar", { p_limite: null, p_offset: 0 });
    expect(groomerPayments.error).toBeNull();
    expect(ids(groomerPayments.data)).toContain(current.payments.crossBranch.id);
    expect(ids(groomerPayments.data)).not.toContain(current.payments.otherBranch.id);

    const driverPayments = await driver.client.rpc("pagos_listar", { p_limite: null, p_offset: 0 });
    expect(driverPayments.error).toBeNull();
    expect(ids(driverPayments.data)).toEqual(expect.arrayContaining([
      current.payments.crossBranch.id,
      current.payments.otherBranch.id
    ]));
    expect(ids(driverPayments.data)).not.toContain(current.payments.completed.id);

    const managerReports = await manager.client.rpc("reportes_sucursales_obtener");
    expect(managerReports.error).toBeNull();
    expect(ids(managerReports.data)).toContain(current.branches.a.id);
    expect(ids(managerReports.data)).not.toContain(current.branches.b.id);

    const paymentReplacement = await manager.client.rpc("pagos_reemplazar_lista", {
      p_registro_servicio_id: current.records.inProgress.id,
      p_pagos: [],
      p_motivo: null
    });
    expect(paymentReplacement.error).toBeNull();

    await expectDenied(
      manager.client,
      "pagos_reemplazar_lista",
      {
        p_registro_servicio_id: current.records.crossBranch.id,
        p_pagos: [{ metodo_pago_id: current.payments.crossBranch.metodo_pago_id, monto: 10 }],
        p_motivo: null
      },
      "PN001",
      "REGISTRO_NO_ENCONTRADO"
    );

    for (const session of [groomer, driver]) {
      await expectDenied(
        session.client,
        "citas_insertar",
        {
          p_mascota_id: current.pet.id,
          p_sucursal_id: session === driver ? current.branches.b.id : current.branches.a.id,
          p_peluquero_id: current.groomer.id,
          p_servicio_id: current.services.primary.id,
          p_inicio_programado: "2031-01-13T15:00:00-06:00",
          p_origen: "presencial"
        },
        "PA001",
        "ROL_NO_AUTORIZADO"
      );
      await expectErrorCode(
        session.client,
        "pagos_reemplazar_lista",
        {
          p_registro_servicio_id: current.records.crossBranch.id,
          p_pagos: [{ metodo_pago_id: current.payments.crossBranch.metodo_pago_id, monto: 1 }],
          p_motivo: null
        },
        "42501"
      );
      await expectDenied(session.client, "reportes_sucursales_obtener", {}, "PA001", "REPORTES_NO_AUTORIZADOS");
    }

    await expectDenied(
      manager.client,
      "registros_servicio_obtener_por_id",
      { p_id: current.records.crossBranch.id },
      "PN001",
      "REGISTRO_NO_ENCONTRADO"
    );
  });

  it("permite apoyo del groomer en otra sucursal solo para trabajo asignado", async () => {
    const current = fixture.current!;
    const { client } = await signIn("groomer");

    const agenda = await client.rpc("citas_obtener_agenda", { p_sucursal_id: current.branches.b.id, ...range });
    expect(agenda.error).toBeNull();
    expect(ids(agenda.data)).toContain(current.appointments.crossBranch.id);
    expect(ids(agenda.data)).not.toContain(current.appointments.otherBranch.id);

    const records = await client.rpc("registros_servicio_listar", {
      p_limite: null,
      p_offset: 0,
      p_sucursal_id: current.branches.b.id
    });
    expect(records.error).toBeNull();
    expect(ids(records.data)).toContain(current.records.crossBranch.id);
    expect(ids(records.data)).not.toContain(current.records.otherBranch.id);

    await expectDenied(
      client,
      "registros_servicio_obtener_por_id",
      { p_id: current.records.otherBranch.id },
      "PN001",
      "REGISTRO_NO_ENCONTRADO"
    );
  });

  it("limita al driver a su sucursal asignada", async () => {
    const current = fixture.current!;
    const { client } = await signIn("driver");

    const branchB = await client.rpc("citas_obtener_agenda", { p_sucursal_id: current.branches.b.id, ...range });
    expect(branchB.error).toBeNull();
    expect(ids(branchB.data)).toEqual(expect.arrayContaining([
      current.appointments.crossBranch.id,
      current.appointments.otherBranch.id
    ]));

    const allBranches = await client.rpc("citas_obtener_agenda", { p_sucursal_id: null, ...range });
    expect(allBranches.error).toBeNull();
    expect(ids(allBranches.data)).not.toContain(current.appointments.primary.id);
    expect(ids(allBranches.data)).not.toContain(current.appointments.completed.id);

    await expectDenied(
      client,
      "citas_obtener_agenda",
      { p_sucursal_id: current.branches.a.id, ...range },
      "PA001",
      "SUCURSAL_NO_AUTORIZADA"
    );
  });

  it("expone auditorías globales solo a administrador y propietario", async () => {
    const current = fixture.current!;
    const administrator = await signIn("administrator");
    const owner = await signIn("owner");
    const manager = await signIn("manager");
    const groomer = await signIn("groomer");
    const driver = await signIn("driver");

    for (const session of [administrator, owner]) {
      const audits = await session.client.rpc("auditorias_listar", { p_limite: null, p_offset: 0 });
      expect(audits.error).toBeNull();
      expect(ids(audits.data)).toEqual(expect.arrayContaining([current.audits.a.id, current.audits.b.id]));
    }

    for (const session of [manager, groomer]) {
      const audits = await session.client.rpc("auditorias_listar", { p_limite: null, p_offset: 0 });
      expect(audits.error).toBeNull();
      expect(ids(audits.data)).toContain(current.audits.a.id);
      expect(ids(audits.data)).not.toContain(current.audits.b.id);
      await expectDenied(
        session.client,
        "auditorias_obtener_por_id",
        { p_id: current.audits.b.id },
        "PN001",
        "REGISTRO_NO_ENCONTRADO"
      );
    }

    const driverAudits = await driver.client.rpc("auditorias_listar", { p_limite: null, p_offset: 0 });
    expect(driverAudits.error).toBeNull();
    expect(ids(driverAudits.data)).toContain(current.audits.b.id);
    expect(ids(driverAudits.data)).not.toContain(current.audits.a.id);
    await expectDenied(
      driver.client,
      "auditorias_obtener_por_id",
      { p_id: current.audits.a.id },
      "PN001",
      "REGISTRO_NO_ENCONTRADO"
    );

    await expectDenied(manager.client, "auditorias_listar_todos", { p_limite: null, p_offset: 0 }, "PA001", "USUARIO_NO_AUTORIZADO");
  });
});
