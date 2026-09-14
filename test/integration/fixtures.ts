import { execFileSync } from "node:child_process";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createLocalServiceClient } from "./clients";

export const FIXTURE_PASSWORD = "LocalIntegration123!";

export const FIXTURE_USERS = {
  administrator: {
    id: "00000000-0000-4000-8000-000000000101",
    email: "integration-administrator@local.test",
    name: "Integration Administrator",
    username: "integration-administrator",
    phone: "+50255500101"
  },
  owner: {
    id: "00000000-0000-4000-8000-000000000102",
    email: "integration-owner@local.test",
    name: "Integration Owner",
    username: "integration-owner",
    phone: "+50255500102"
  },
  manager: {
    id: "00000000-0000-4000-8000-000000000103",
    email: "integration-manager@local.test",
    name: "Integration Manager",
    username: "integration-manager",
    phone: "+50255500103"
  },
  groomer: {
    id: "00000000-0000-4000-8000-000000000104",
    email: "integration-groomer@local.test",
    name: "Integration Groomer",
    username: "integration-groomer",
    phone: "+50255500104"
  },
  driver: {
    id: "00000000-0000-4000-8000-000000000105",
    email: "integration-driver@local.test",
    name: "Integration Driver",
    username: "integration-driver",
    phone: "+50255500105"
  },
  inactive: {
    id: "00000000-0000-4000-8000-000000000106",
    email: "integration-inactive@local.test",
    name: "Integration Inactive",
    username: "integration-inactive",
    phone: "+50255500106"
  }
} as const;

async function requireData<T>(operation: string, data: T | null, error: { message: string } | null) {
  if (error) throw new Error(`${operation} failed: ${error.message}`);
  if (data === null) throw new Error(`${operation} returned no data.`);
  return data;
}

async function insertOne(client: SupabaseClient, table: string, values: Record<string, unknown>) {
  const result = await client.from(table).insert(values).select().single();
  return requireData(`insert ${table}`, result.data, result.error);
}

async function updateOne(client: SupabaseClient, table: string, id: string, values: Record<string, unknown>) {
  const result = await client.from(table).update(values).eq("id", id).select().single();
  return requireData(`update ${table}/${id}`, result.data, result.error);
}

async function createAuthFixtures(service: SupabaseClient) {
  for (const user of Object.values(FIXTURE_USERS)) {
    const deleted = await service.auth.admin.deleteUser(user.id);
    if (deleted.error && !deleted.error.message.toLowerCase().includes("not found")) {
      throw new Error(`delete Auth fixture ${user.email} failed: ${deleted.error.message}`);
    }

    const created = await service.auth.admin.createUser({
      id: user.id,
      email: user.email,
      password: FIXTURE_PASSWORD,
      email_confirm: true
    });
    if (created.error) throw new Error(`create Auth fixture ${user.email} failed: ${created.error.message}`);
  }
}

async function createProfileFixtures(service: SupabaseClient) {
  const profiles = Object.values(FIXTURE_USERS).map((user) => ({
    id: user.id,
    nombre: user.name,
    nombre_usuario: user.username,
    telefono: user.phone,
    rol: "administrador",
    alcance_acceso: "todas_las_sucursales",
    activo: true
  }));
  const inserted = await service.from("usuarios").insert(profiles).select("id");
  await requireData("insert usuarios", inserted.data, inserted.error);
}

async function buildIntegrationFixtures() {
  const service = createLocalServiceClient();
  await createAuthFixtures(service);
  await createProfileFixtures(service);

  const branchA = await insertOne(service, "sucursales", {
    nombre: "Integration Branch A",
    direccion: "1 Calle 1-01, Zona 10",
    telefono: "+50255500201",
    activo: true
  });
  const branchB = await insertOne(service, "sucursales", {
    nombre: "Integration Branch B",
    direccion: "2 Calle 2-02, Zona 15",
    telefono: "+50255500202",
    activo: true
  });

  const assignments = await service.from("usuarios_sucursales").insert([
    { usuario_id: FIXTURE_USERS.manager.id, sucursal_id: branchA.id, activo: true },
    { usuario_id: FIXTURE_USERS.groomer.id, sucursal_id: branchA.id, activo: true },
    { usuario_id: FIXTURE_USERS.driver.id, sucursal_id: branchB.id, activo: true }
  ]);
  await requireData("insert usuarios_sucursales", assignments.data ?? true, assignments.error);

  await updateOne(service, "usuarios", FIXTURE_USERS.owner.id, { rol: "propietario" });
  await updateOne(service, "usuarios", FIXTURE_USERS.manager.id, {
    rol: "encargado",
    alcance_acceso: "sucursales_asignadas"
  });
  await updateOne(service, "usuarios", FIXTURE_USERS.groomer.id, {
    rol: "groomer",
    alcance_acceso: "sucursales_asignadas"
  });
  await updateOne(service, "usuarios", FIXTURE_USERS.driver.id, {
    rol: "driver",
    alcance_acceso: "sucursales_asignadas"
  });
  await updateOne(service, "usuarios", FIXTURE_USERS.inactive.id, {
    rol: "encargado",
    alcance_acceso: "sucursales_asignadas",
    activo: false
  });

  const groomer = await insertOne(service, "peluqueros", {
    nombre: "Integration Groomer",
    telefono: "+50255500301",
    color_calendario: "#3366CC",
    activo: true
  });
  await updateOne(service, "peluqueros", String(groomer.id), { usuario_id: FIXTURE_USERS.groomer.id });
  const unassignedGroomer = await insertOne(service, "peluqueros", {
    nombre: "Integration Unassigned Groomer",
    telefono: "+50255500302",
    color_calendario: "#CC6633",
    activo: true
  });

  const sizeResult = await service.from("tamanos").select().eq("id", 1).single();
  const size = await requireData("select default size", sizeResult.data, sizeResult.error);
  const primaryService = await insertOne(service, "servicios", {
    nombre: "Integration Bath",
    duracion_minutos: 60,
    es_adicional: false,
    precio: null,
    activo: true
  });
  const otherService = await insertOne(service, "servicios", {
    nombre: "Integration Nail Trim",
    duracion_minutos: null,
    es_adicional: true,
    precio: 20,
    activo: true
  });
  await insertOne(service, "precios_servicios", {
    servicio_id: primaryService.id,
    especie: "perro",
    tamano_id: size.id,
    precio: 75,
    precio_promocional: null,
    duracion_minutos: 60,
    activo: true
  });

  const customer = await insertOne(service, "clientes", {
    nombre: "Integration Customer",
    telefono: "+50255500401",
    email: "integration-customer@local.test",
    whatsapp_opt_in: false,
    sms_opt_in: false,
    notas: "",
    activo: true
  });
  const pet = await insertOne(service, "mascotas", {
    cliente_id: customer.id,
    nombre: "Integration Pet",
    especie: "perro",
    raza: "Criollo",
    tamano_id: size.id,
    activo: true
  });
  const otherCustomer = await insertOne(service, "clientes", {
    nombre: "Integration Other Customer",
    telefono: "+50255500402",
    email: "integration-other-customer@local.test",
    whatsapp_opt_in: false,
    sms_opt_in: false,
    notas: "",
    activo: true
  });
  const otherPet = await insertOne(service, "mascotas", {
    cliente_id: otherCustomer.id,
    nombre: "Integration Other Pet",
    especie: "perro",
    raza: "Criollo",
    tamano_id: size.id,
    activo: true
  });
  const inactiveCustomer = await insertOne(service, "clientes", {
    nombre: "Integration Inactive Customer",
    telefono: "+50255500403",
    email: "integration-inactive-customer@local.test",
    whatsapp_opt_in: false,
    sms_opt_in: false,
    notas: "",
    activo: false
  });
  const inactivePet = await insertOne(service, "mascotas", {
    cliente_id: inactiveCustomer.id,
    nombre: "Integration Inactive Pet",
    especie: "perro",
    raza: "Criollo",
    tamano_id: size.id,
    activo: false
  });
  const inactiveService = await insertOne(service, "servicios", {
    nombre: "Integration Inactive Service",
    duracion_minutos: 45,
    es_adicional: false,
    precio: null,
    activo: false
  });
  const paymentMethodResult = await service.from("metodos_pago").select().eq("id", 1).single();
  const paymentMethod = await requireData("select cash payment method", paymentMethodResult.data, paymentMethodResult.error);

  const createAppointment = (start: string, branchId = branchA.id, groomerId = groomer.id, petId = pet.id, serviceId = primaryService.id) => insertOne(service, "citas", {
    mascota_id: petId,
    sucursal_id: branchId,
    peluquero_id: groomerId,
    servicio_id: serviceId,
    creada_por_usuario_id: FIXTURE_USERS.administrator.id,
    inicio_programado: start,
    fin_programado: new Date(new Date(start).getTime() + 60 * 60 * 1000).toISOString(),
    estado: "programada",
    origen: "presencial",
    activo: true
  });
  const appointment = await createAppointment("2030-01-10T15:00:00-06:00");
  const overlappingAppointment = await createAppointment("2030-01-10T15:30:00-06:00");
  const completedAppointment = await createAppointment("2030-01-11T15:00:00-06:00");
  const crossBranchAppointment = await createAppointment("2030-01-12T15:00:00-06:00", branchB.id);
  const otherBranchAppointment = await createAppointment("2030-01-12T17:00:00-06:00", branchB.id, unassignedGroomer.id);
  const inactiveAppointment = await createAppointment("2030-01-13T15:00:00-06:00", branchA.id, groomer.id, inactivePet.id, primaryService.id);

  execFileSync("docker", ["exec", "-i", "supabase_db_myPetStore", "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"], {
    input: `
BEGIN;
UPDATE public.citas SET estado = 'atendida' WHERE id = ${appointment.id};
INSERT INTO public.registros_servicio (
  id, cita_id, servicio_id, peluquero_id, tamano_id, estado, activo,
  firma_ingreso_url, observaciones_ingreso, notas_servicio
) VALUES (
  301, ${appointment.id}, ${primaryService.id}, ${groomer.id}, ${size.id},
  'en_progreso', TRUE, 'integration/signatures/intake.png', '', ''
);
COMMIT;

BEGIN;
UPDATE public.citas SET estado = 'atendida' WHERE id = ${completedAppointment.id};
INSERT INTO public.registros_servicio (
  id, cita_id, servicio_id, peluquero_id, tamano_id, estado, activo,
  firma_ingreso_url, observaciones_ingreso, notas_servicio, inicio_real
) VALUES (
  302, ${completedAppointment.id}, ${primaryService.id}, ${groomer.id}, ${size.id},
  'en_progreso', TRUE, 'integration/signatures/intake.png', '', '', '2020-01-11T15:00:00-06:00'
);
INSERT INTO public.pagos (
  registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo
) VALUES (302, ${paymentMethod.id}, 75, '${FIXTURE_USERS.administrator.id}', TRUE);
UPDATE public.registros_servicio
SET firma_entrega_url = 'integration/signatures/delivery.png',
    notas_servicio = 'Completed fixture',
    precio_base = 75,
    descuento_cupon = 0,
    monto_final = 75,
    monto_pagado = 75,
    estado = 'completado'
WHERE id = 302;

UPDATE public.citas
SET estado = 'atendida'
WHERE id IN (${crossBranchAppointment.id}, ${otherBranchAppointment.id});

INSERT INTO public.registros_servicio (
  id, cita_id, servicio_id, peluquero_id, tamano_id, estado, activo,
  firma_ingreso_url, observaciones_ingreso, notas_servicio
) VALUES
  (303, ${crossBranchAppointment.id}, ${primaryService.id}, ${groomer.id}, ${size.id},
   'en_progreso', TRUE, 'integration/signatures/intake-b-assigned.png', '', ''),
  (304, ${otherBranchAppointment.id}, ${primaryService.id}, ${unassignedGroomer.id}, ${size.id},
   'en_progreso', TRUE, 'integration/signatures/intake-b-other.png', '', '');

INSERT INTO public.pagos (
  registro_servicio_id, metodo_pago_id, monto, creado_por_usuario_id, activo
) VALUES
  (303, ${paymentMethod.id}, 10, '${FIXTURE_USERS.administrator.id}', TRUE),
  (304, ${paymentMethod.id}, 11, '${FIXTURE_USERS.administrator.id}', TRUE);
COMMIT;
`,
    encoding: "utf8"
  });

  const inProgressResult = await service.from("registros_servicio").select().eq("id", 301).single();
  const inProgressRecord = await requireData("select in-progress record", inProgressResult.data, inProgressResult.error);
  const completedRecordResult = await service.from("registros_servicio").select().eq("id", 302).single();
  const completedRecordDraft = await requireData("select completed record", completedRecordResult.data, completedRecordResult.error);
  const branchAssignedResult = await service.from("registros_servicio").select().eq("id", 303).single();
  const branchAssignedRecord = await requireData("select branch-assigned record", branchAssignedResult.data, branchAssignedResult.error);
  const otherBranchResult = await service.from("registros_servicio").select().eq("id", 304).single();
  const otherBranchRecord = await requireData("select other branch record", otherBranchResult.data, otherBranchResult.error);

  const paymentResult = await service.from("pagos").select().eq("registro_servicio_id", 302).single();
  const completedPayment = await requireData("select completed payment", paymentResult.data, paymentResult.error);
  const branchAssignedPaymentResult = await service.from("pagos").select().eq("registro_servicio_id", 303).single();
  const branchAssignedPayment = await requireData("select branch-assigned payment", branchAssignedPaymentResult.data, branchAssignedPaymentResult.error);
  const otherBranchPaymentResult = await service.from("pagos").select().eq("registro_servicio_id", 304).single();
  const otherBranchPayment = await requireData("select other branch payment", otherBranchPaymentResult.data, otherBranchPaymentResult.error);

  const storagePaths = [
    `services/${completedAppointment.id}/ingreso/00000000-0000-4000-8000-000000000201.png`,
    `services/${completedAppointment.id}/egreso/00000000-0000-4000-8000-000000000202.png`
  ];
  for (const path of storagePaths) {
    const uploaded = await service.storage.from("petstore").upload(path, new ArrayBuffer(11), {
      contentType: "image/png",
      upsert: true
    });
    if (uploaded.error) throw new Error(`upload ${path} failed: ${uploaded.error.message}`);
  }

  const auditA = await insertOne(service, "auditorias", {
    tipo_entidad: "integration",
    entidad_id: "branch-a-visible",
    accion: "fixture",
    valores_nuevos: { branch: "a" },
    sucursal_id: branchA.id,
    usuario_id: FIXTURE_USERS.administrator.id
  });
  const auditB = await insertOne(service, "auditorias", {
    tipo_entidad: "integration",
    entidad_id: "branch-b-protected",
    accion: "fixture",
    valores_nuevos: { branch: "b" },
    sucursal_id: branchB.id,
    usuario_id: FIXTURE_USERS.administrator.id
  });

  const coupons = {
    valid: await insertOne(service, "cupones", {
      id: "00000000-0000-4000-8000-000000000201",
      nombre: "Integration Valid Coupon",
      cliente_id: customer.id,
      servicio_id: primaryService.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2099-12-31",
      activo: true,
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: FIXTURE_USERS.administrator.id
    }),
    expired: await insertOne(service, "cupones", {
      id: "00000000-0000-4000-8000-000000000202",
      nombre: "Integration Expired Coupon",
      cliente_id: customer.id,
      servicio_id: primaryService.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2000-01-01",
      activo: true,
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: FIXTURE_USERS.administrator.id
    }),
    redeemed: await insertOne(service, "cupones", {
      id: "00000000-0000-4000-8000-000000000203",
      nombre: "Integration Redeemed Coupon",
      cliente_id: customer.id,
      servicio_id: primaryService.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2099-12-31",
      activo: false,
      canjeado_en: "2030-01-01T12:00:00-06:00",
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: FIXTURE_USERS.administrator.id
    }),
    wrongService: await insertOne(service, "cupones", {
      id: "00000000-0000-4000-8000-000000000204",
      nombre: "Integration Wrong Service Coupon",
      cliente_id: customer.id,
      servicio_id: otherService.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2099-12-31",
      activo: true,
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: FIXTURE_USERS.administrator.id
    }),
    wrongCustomer: await insertOne(service, "cupones", {
      id: "00000000-0000-4000-8000-000000000205",
      nombre: "Integration Wrong Customer Coupon",
      cliente_id: otherCustomer.id,
      servicio_id: primaryService.id,
      tipo_descuento: "porcentaje",
      valor: 10,
      fecha_expiracion: "2099-12-31",
      activo: true,
      uso_unico: true,
      origen: "manual",
      creado_por_usuario_id: FIXTURE_USERS.administrator.id
    })
  };

  await updateOne(service, "citas", String(inactiveAppointment.id), { activo: false });

  return {
    users: FIXTURE_USERS,
    branches: { a: branchA, b: branchB },
    customer,
    otherCustomer,
    inactiveCustomer,
    pet,
    otherPet,
    inactivePet,
    size,
    groomer,
    unassignedGroomer,
    services: { primary: primaryService, other: otherService, inactive: inactiveService },
    appointments: {
      primary: appointment,
      overlapping: overlappingAppointment,
      completed: completedAppointment,
      crossBranch: crossBranchAppointment,
      otherBranch: otherBranchAppointment,
      inactive: inactiveAppointment
    },
    records: {
      inProgress: inProgressRecord,
      completed: completedRecordDraft,
      crossBranch: branchAssignedRecord,
      otherBranch: otherBranchRecord
    },
    payments: { completed: completedPayment, crossBranch: branchAssignedPayment, otherBranch: otherBranchPayment },
    audits: { a: auditA, b: auditB },
    coupons,
    storagePaths
  };
}

let integrationFixtures: ReturnType<typeof buildIntegrationFixtures> | undefined;

export function createIntegrationFixtures() {
  return (integrationFixtures ??= buildIntegrationFixtures());
}
