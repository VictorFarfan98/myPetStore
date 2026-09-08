import "server-only";

import { createUserSupabaseClient } from "./supabase/server";
import { emptyAppData } from "./empty-app-data";
import { rpcCall } from "./rpc/core";
import { RPC_NAMES } from "./rpc/names";
import type {
  CitaRow,
  ClienteRow,
  ConfiguracionSistemaRow,
  MascotaRow,
  PrecioServicioRow,
  MetodoPagoRow,
  PagoRow,
  RegistroServicioRow,
  RecordatorioCitaRow,
  ServicioRow,
  SucursalRow,
  TamanoRow,
  PeluqueroRow,
  UsuarioRow,
  UsuarioSucursalRow,
  RpcListEnvelope,
  RpcResult
} from "./infrastructure/rpc/types";
import type { AppData, AppointmentSource, AppointmentStatus, PetSize, Role, Species, SystemRole } from "./domain/types";

function toIso(value: Date | string | null | undefined) {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").trim();
}

function dateInGuatemala(value: Date | string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}

function normalizeSpecies(value: string | null | undefined): Species {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized === "perro" || normalized === "gato" || normalized === "otro") {
    return normalized;
  }
  return "otro";
}

function normalizeSize(value: string | null | undefined): PetSize {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized.includes("pelo corto")) return "pelo_corto";
  if (normalized.includes("pelo largo")) return "pelo_largo";
  if (normalized.includes("pequ")) return "pequeno";
  if (normalized.includes("med")) return "mediano";
  if (normalized.includes("gig")) return "gigante";
  return "grande";
}

function normalizeRole(value: string | null | undefined): Role {
  if (value === "encargado") return "staff";
  if (value === "groomer") return "groomer";
  if (value === "driver") return "driver";
  return "manager";
}

function normalizeStatus(cita: CitaRow, registro?: RegistroServicioRow): AppointmentStatus {
  if (registro?.estado === "completado" || cita.estado === "atendida") return "completed";
  if (registro?.estado === "en_progreso") return "in_progress";
  if (cita.estado === "cancelada") return "cancelled";
  if (cita.estado === "no_asistio") return "no_show";
  return "scheduled";
}

function normalizeSource(value: string | null | undefined): AppointmentSource {
  if (value === "telefono") return "phone";
  if (value === "presencial") return "walk_in";
  if (value === "whatsapp") return "whatsapp";
  if (value === "google") return "google";
  if (value === "pauta_whatsapp") return "whatsapp_ad";
  if (value === "pauta_instagram") return "instagram_ad";
  if (value === "servicio_domicilio") return "home_service";
  return "online";
}

function colorForIndex(index: number) {
  const palette = ["#0F766E", "#7C3AED", "#2563EB", "#D97706", "#DB2777", "#059669", "#DC2626"];
  return palette[index % palette.length];
}

function must<T>(value: RpcResult<RpcListEnvelope<T>>, label: string): T[] {
  if (value.error || value.data === null) {
    throw new Error(`Failed to load ${label}: ${value.error?.code ?? "UNKNOWN"} ${value.error?.message ?? "Empty response"}`);
  }

  return value.data.datos;
}

function mustRow<T>(value: RpcResult<T>, label: string): T {
  if (value.error || value.data === null) {
    throw new Error(`Failed to load ${label} ${value.error?.code ?? "UNKNOWN"} ${value.error?.message ?? "Empty response"}`);
  }
  return value.data;
}

function emptyListResult<T>(): Promise<RpcResult<RpcListEnvelope<T>>> {
  return Promise.resolve({ data: { datos: [], total: 0, limite: 0, offset: 0 }, error: null });
}

function mapBranch(row: SucursalRow) {
  return {
    id: row.id,
    name: row.nombre,
    address: row.direccion,
    phone: row.telefono,
    active: row.activo
  };
}

function mapCustomer(row: ClienteRow) {
  return {
    id: row.id,
    name: row.nombre,
    phone: row.telefono,
    email: normalizeText(row.email),
    whatsappOptIn: row.whatsapp_opt_in,
    smsOptIn: row.sms_opt_in,
    notes: normalizeText(row.notas)
  };
}

function mapPet(row: MascotaRow, sizeById: Map<number, string | undefined>) {
  return {
    id: row.id,
    customerId: row.cliente_id,
    name: row.nombre,
    species: normalizeSpecies(row.especie),
    breed: normalizeText(row.raza),
    size: normalizeSize(sizeById.get(row.tamano_id)),
    profilePhotoUrl: row.foto_perfil_url ?? undefined,
    birthdate: toIso(row.fecha_nacimiento),
    ageEstimate: undefined,
    healthNotes: normalizeText(row.notas_salud),
    behaviorNotes: normalizeText(row.notas_comportamiento)
  };
}

function buildUsers(args: {
  users: UsuarioRow[];
  peluqueros: PeluqueroRow[];
  assignments: UsuarioSucursalRow[];
  activeBranchIds: number[];
  employeeIdMap: Map<string, number>;
  groomerIdMap: Map<number, number>;
}) {
  const employeeBranchMap = new Map<number, number[]>();
  args.assignments.forEach((assignment) => {
    const userId = args.employeeIdMap.get(assignment.usuario_id);
    if (!userId) return;

    const branchIds = employeeBranchMap.get(userId) ?? [];
    if (!branchIds.includes(assignment.sucursal_id)) {
      branchIds.push(assignment.sucursal_id);
      employeeBranchMap.set(userId, branchIds);
    }
  });

  const employees = args.users
    .filter((user) => user.activo)
    .sort((a, b) => a.nombre_usuario.localeCompare(b.nombre_usuario))
    .map((user) => {
      const linkedGroomer = args.peluqueros.find((row) => row.usuario_id === user.id);
      const id = linkedGroomer?.id ?? args.employeeIdMap.get(user.id) ?? 0;

      return {
        id,
        name: user.nombre,
        email: user.nombre_usuario,
        phone: user.telefono ?? "",
        role: normalizeRole(user.rol),
        branchIds:
          user.rol === "administrador" || user.rol === "propietario"
            ? args.activeBranchIds
            : employeeBranchMap.get(args.employeeIdMap.get(user.id) ?? id) ?? [],
        active: user.activo,
        calendarColor: linkedGroomer?.color_calendario ?? undefined
      };
    });

  const groomers = args.peluqueros
    .filter((row) => row.activo && !args.users.some((user) => user.id === row.usuario_id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map((row, index) => {
      const id = args.groomerIdMap.get(row.id) ?? 0;

      return {
        id,
        name: row.nombre,
        email: row.telefono ?? row.nombre,
        phone: row.telefono ?? "",
        role: "groomer" as const,
        branchIds: args.activeBranchIds,
        active: row.activo,
        calendarColor: row.color_calendario ?? colorForIndex(index)
      };
    });

  return [...employees, ...groomers];
}

function buildAppointments(args: {
  citas: CitaRow[];
  registrosByAppointment: Map<number, RegistroServicioRow>;
  createdByMap: Map<string, number>;
  groomerMap: Map<number, number>;
}) {
  return args.citas
    .filter((cita) => cita.activo)
    .map((cita) => {
      const registro = args.registrosByAppointment.get(cita.id);

      return {
        id: cita.id,
        branchId: cita.sucursal_id,
        petId: cita.mascota_id,
        groomerId: cita.peluquero_id ? args.groomerMap.get(cita.peluquero_id) ?? 0 : 0,
        serviceIds: [cita.servicio_id],
        scheduledStart: cita.inicio_programado,
        scheduledEnd: cita.fin_programado,
        status: normalizeStatus(cita, registro),
        source: normalizeSource(cita.origen),
        notes: normalizeText(registro?.observaciones_ingreso ?? registro?.notas_servicio),
        createdById: args.createdByMap.get(cita.creada_por_usuario_id) ?? 0
      };
    });
}

async function buildGroomingRecords(args: {
  registros: RegistroServicioRow[];
  preciosServicios: PrecioServicioRow[];
  serviceById: Map<number, ServicioRow>;
  citaById: Map<number, CitaRow>;
  customerNameByPetId: Map<number, string>;
}) {
  return Promise.all(args.registros
    .filter((registro) => registro.activo)
    .map((registro) => {
      const cita = args.citaById.get(registro.cita_id);
      const customerName = cita ? args.customerNameByPetId.get(cita.mascota_id) : undefined;
      const intakePhotoPaths = (registro.fotos ?? []).filter((photo) => photo.momento === "ingreso").map((photo) => photo.ruta_storage);
      const completionPhotoPaths = (registro.fotos ?? []).filter((photo) => photo.momento === "egreso").map((photo) => photo.ruta_storage);
      const configuredPrice = args.preciosServicios.find((price) => price.activo && price.servicio_id === registro.servicio_id && price.tamano_id === registro.tamano_id)?.precio;
      const primaryService = args.serviceById.get(registro.servicio_id);
      const serviceItems = [
        {
          name: primaryService?.nombre ?? `Servicio #${registro.servicio_id}`,
          price: registro.precio_base ?? configuredPrice ?? "0"
        },
        ...(registro.adicionales ?? []).map((additional) => ({
          name: args.serviceById.get(additional.servicio_id)?.nombre ?? `Servicio adicional #${additional.servicio_id}`,
          price: (Number(additional.precio ?? args.serviceById.get(additional.servicio_id)?.precio ?? 0) * (additional.cantidad ?? 1)).toFixed(2),
          quantity: additional.cantidad
        }))
      ];

      return {
        id: registro.id,
        appointmentId: registro.cita_id,
        serviceId: registro.servicio_id,
        groomerId: registro.peluquero_id,
        sizeId: registro.tamano_id,
        additionalServiceIds: registro.adicionales?.map((additional) => additional.servicio_id) ?? [],
        actualStart: toIso(registro.inicio_real),
        actualEnd: toIso(registro.fin_real),
        groomerNotes: normalizeText(registro.notas_servicio),
        outcome: normalizeText(registro.estado),
        intakeSignatureName: customerName,
        intakeSignatureImageUrl: registro.firma_ingreso_url ?? undefined,
        intakeSignedAt: toIso(registro.firma_ingreso_en),
        completionSignatureName: customerName,
        completionSignatureImageUrl: registro.firma_entrega_url ?? undefined,
        completionSignedAt: toIso(registro.firma_entrega_en),
        satisfactionNotes: normalizeText(registro.comentario_satisfaccion),
        intakePhotoUrls: [],
        completionPhotoUrls: [],
        intakePhotoPaths,
        completionPhotoPaths,
        finalAmount: registro.monto_final ?? configuredPrice ?? undefined,
        usesPromotion: registro.usar_promocion,
        paidAmount: registro.monto_pagado ?? undefined,
        couponId: registro.cupon_id ?? undefined,
        discountAmount: registro.descuento_cupon ?? undefined,
        serviceItems,
        conditions: [
          registro.heridas_visibles && "Heridas visibles",
          registro.raspones && "Raspones",
          registro.piel_irritada && "Piel irritada / enrojecida",
          registro.costras && "Costras",
          registro.inflamacion && "Inflamacion",
          registro.cojera && "Cojera",
          registro.dolor_al_tocar && "Dolor al tocar"
        ].filter((value): value is string => Boolean(value)),
        parasites: [
          registro.pulgas && "Pulgas",
          registro.garrapatas && "Garrapatas",
          registro.piojos && "Piojos"
        ].filter((value): value is string => Boolean(value))
      };
    }));
}

export async function getAppData(options: { recordsLimit?: number | null; recordsOffset?: number; recordsBranchId?: number | null; recordsDate?: string; includeReminderLogs?: boolean; paymentsForRecords?: boolean; dashboardOnly?: boolean; agendaOnly?: boolean } = {}): Promise<AppData> {
  try {
    const supabase = await createUserSupabaseClient();
    const dashboardOnly = options.dashboardOnly === true;
    const agendaOnly = options.agendaOnly === true;

    const [
      branchesResult,
      usersResult,
      peluquerosResult,
      assignmentsResult,
      customersResult,
      petsResult,
      tamanosResult,
      servicesResult,
      preciosServiciosResult,
      paymentMethodsResult,
      citasResult,
      registrosResult,
      paymentsResult,
      reminderLogsResult,
      configResult,
      profileResult
    ] = await Promise.all([
      rpcCall<RpcListEnvelope<SucursalRow>>(RPC_NAMES.branchesList, { p_limite: null, p_offset: 0 }, supabase),
      rpcCall<RpcListEnvelope<UsuarioRow>>(RPC_NAMES.usersList, { p_limite: null, p_offset: 0 }, supabase),
      rpcCall<RpcListEnvelope<PeluqueroRow>>(RPC_NAMES.groomersList, { p_limite: null, p_offset: 0 }, supabase),
      rpcCall<RpcListEnvelope<UsuarioSucursalRow>>(RPC_NAMES.userBranchesList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly ? emptyListResult<ClienteRow>() : rpcCall<RpcListEnvelope<ClienteRow>>(RPC_NAMES.customersList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly ? emptyListResult<MascotaRow>() : rpcCall<RpcListEnvelope<MascotaRow>>(RPC_NAMES.petsList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly ? emptyListResult<TamanoRow>() : rpcCall<RpcListEnvelope<TamanoRow>>(RPC_NAMES.sizesList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly ? emptyListResult<ServicioRow>() : rpcCall<RpcListEnvelope<ServicioRow>>(RPC_NAMES.servicesList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly ? emptyListResult<PrecioServicioRow>() : rpcCall<RpcListEnvelope<PrecioServicioRow>>(RPC_NAMES.servicePricesList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly || agendaOnly ? emptyListResult<MetodoPagoRow>() : rpcCall<RpcListEnvelope<MetodoPagoRow>>(RPC_NAMES.paymentMethodsList, { p_limite: null, p_offset: 0 }, supabase),
      rpcCall<RpcListEnvelope<CitaRow>>(RPC_NAMES.appointmentsList, { p_limite: null, p_offset: 0 }, supabase),
      rpcCall<RpcListEnvelope<RegistroServicioRow>>(RPC_NAMES.groomingRecordsList, {
        p_limite: options.recordsLimit ?? null,
        p_offset: options.recordsOffset ?? 0,
        p_sucursal_id: options.recordsBranchId ?? null
      }, supabase),
      dashboardOnly || agendaOnly || options.paymentsForRecords ? emptyListResult<PagoRow>() : rpcCall<RpcListEnvelope<PagoRow>>(RPC_NAMES.paymentsList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly || agendaOnly || options.includeReminderLogs === false ? emptyListResult<RecordatorioCitaRow>() : rpcCall<RpcListEnvelope<RecordatorioCitaRow>>(RPC_NAMES.reminderLogsList, { p_limite: null, p_offset: 0 }, supabase),
      dashboardOnly || agendaOnly ? Promise.resolve(null) : rpcCall<ConfiguracionSistemaRow>(RPC_NAMES.systemConfigGet, {}, supabase),
      dashboardOnly ? Promise.resolve(null) : rpcCall<Record<string, unknown>>("usuarios_obtener_perfil_actual", {}, supabase)
    ]);

    const branches = must(branchesResult, "branches").filter((branch) => branch.activo).map(mapBranch);
    const users = must(usersResult, "usuarios").filter((user) => user.activo);
    const peluqueros = must(peluquerosResult, "peluqueros").filter((row) => row.activo);
    const assignments = must(assignmentsResult, "usuarios_sucursales");
    const customers = must(customersResult, "clientes").filter((customer) => customer.activo).map(mapCustomer);
    const tamanos = must(tamanosResult, "tamanos");
    const pets = must(petsResult, "mascotas").filter((pet) => pet.activo);
    const allServicesRows = must(servicesResult, "servicios");
    const servicesRows = allServicesRows.filter((service) => service.activo);
    const serviceById = new Map(allServicesRows.map((service) => [service.id, service]));
    const precioServicios = must(preciosServiciosResult, "precios_servicios");
    const paymentMethods = must(paymentMethodsResult, "metodos_pago").filter((method) => method.activo).map((method) => ({ id: method.id, name: method.nombre }));
    const citas = must(citasResult, "citas");
    const registros = must(registrosResult, "registros_servicio");
    let payments = must(paymentsResult, "pagos");
    if (options.paymentsForRecords && registros.length > 0) {
      const { data, error } = await supabase.from("pagos").select("id, registro_servicio_id, metodo_pago_id, monto").in("registro_servicio_id", registros.map((registro) => registro.id)).eq("activo", true);
      if (error) throw new Error(`Failed to load pagos: ${error.message}`);
      payments = (data ?? []) as PagoRow[];
    }
    const reminderLogs = must(reminderLogsResult, "recordatorios_citas");
    const config = dashboardOnly || agendaOnly ? { habilitar_calificaciones: true } : mustRow(configResult!, "configuracion_sistema");
    const profile = dashboardOnly ? {} : profileResult?.data ?? {};
    const currentUserRole = String(profile.rol ?? "") as SystemRole;
    const currentGroomerId = Number(profile.peluquero_id);

    const sizeById = new Map(tamanos.map((row) => [row.id, row.nombre]));
    const customerNameByPetId = new Map<number, string>();
    pets.forEach((pet) => {
      const customerName = customers.find((customer) => customer.id === pet.cliente_id)?.name ?? "";
      customerNameByPetId.set(pet.id, customerName);
    });

    const createdByMap = new Map<string, number>();
    users
      .slice()
      .sort((a, b) => a.nombre_usuario.localeCompare(b.nombre_usuario))
      .forEach((user, index) => {
        createdByMap.set(user.id, index + 1);
      });

    const groomerMap = new Map<number, number>();
    peluqueros
      .slice()
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .forEach((row, index) => {
        groomerMap.set(row.id, row.id);
      });

    const appUsers = buildUsers({
      users,
      peluqueros,
      assignments,
      activeBranchIds: branches.map((branch) => branch.id),
      employeeIdMap: createdByMap,
      groomerIdMap: groomerMap
    });

    const registrosByAppointment = new Map<number, RegistroServicioRow>();
    registros.forEach((registro) => {
      registrosByAppointment.set(registro.cita_id, registro);
    });

    const citaById = new Map<number, CitaRow>();
    citas.forEach((cita) => {
      citaById.set(cita.id, cita);
    });

    const appointments = buildAppointments({
      citas,
      registrosByAppointment,
      createdByMap,
      groomerMap
    });

    const recordAppointments = options.recordsDate
      ? new Set(citas.filter((cita) => dateInGuatemala(cita.inicio_programado) === options.recordsDate).map((cita) => cita.id))
      : undefined;
    const groomingRecords = dashboardOnly || agendaOnly ? [] : await buildGroomingRecords({
      registros: recordAppointments ? registros.filter((registro) => recordAppointments.has(registro.cita_id)) : registros,
      preciosServicios: precioServicios,
      serviceById,
      citaById,
      customerNameByPetId
    });

    const serviceDurations = precioServicios.map((row) => ({
      serviceId: row.servicio_id,
      species: normalizeSpecies(row.especie),
      size: normalizeSize(sizeById.get(row.tamano_id)),
      minutes: row.duracion_minutos,
      price: row.precio,
      promotionalPrice: row.precio_promocional ?? undefined
    }));

    const petsData = pets.map((pet) => mapPet(pet, sizeById));

    const services = servicesRows.map((service) => ({
      id: service.id,
      name: service.nombre,
      estimatedDurationMinutes: service.duracion_minutos ?? Math.min(...serviceDurations.filter((item) => item.serviceId === service.id).map((item) => item.minutes), 30),
      generalDurationMinutes: service.duracion_minutos ?? undefined,
      price: service.precio ?? undefined,
      additional: service.es_adicional,
      active: service.activo
    }));

    return {
      currentUserRole,
      currentGroomerId: Number.isInteger(currentGroomerId) && currentGroomerId > 0 ? currentGroomerId : undefined,
      ratingsEnabled: config.habilitar_calificaciones,
      branches,
      users: appUsers,
      customers,
      pets: petsData,
      sizes: tamanos.filter((tamano) => tamano.activo).map((tamano) => ({ id: tamano.id, name: tamano.nombre, species: normalizeSpecies(tamano.especie) })),
      services,
      serviceDurations,
      paymentMethods,
      payments: payments.map((payment) => ({ id: payment.id, recordId: payment.registro_servicio_id, methodId: payment.metodo_pago_id, amount: payment.monto })),
      appointments,
      groomingRecords,
      groomingRecordsTotal: registrosResult.data?.total,
      reminderLogs: reminderLogs.map((log) => ({
        id: log.id,
        appointmentId: log.cita_id,
        channel: "whatsapp" as const,
        messageTemplate: log.mensaje,
        manualStatus: "sent" as const,
        timestamp: toIso(log.enviado_en) ?? new Date().toISOString()
      }))
    };
  } catch (error) {
    console.error("Falling back to an empty app state because live RPC data failed.", error);
    return emptyAppData;
  }
}
