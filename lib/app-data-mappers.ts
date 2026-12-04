import type {
  CitaRow,
  CitaAgendaRow,
  ClienteRow,
  MascotaRow,
  PeluqueroRow,
  PrecioServicioRow,
  RegistroServicioRow,
  ServicioRow,
  SucursalRow,
  UsuarioRow,
  UsuarioSucursalRow
} from "./infrastructure/rpc/types";
import type { AppointmentSource, AppointmentStatus, PetSize, Role, Species } from "./domain/types";

export function toIso(value: Date | string | null | undefined) {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : value;
}

export function normalizeText(value: string | null | undefined) {
  return (value ?? "").trim();
}

export function normalizeSpecies(value: string | null | undefined): Species {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized === "perro" || normalized === "gato" || normalized === "otro") {
    return normalized;
  }
  return "otro";
}

export function normalizeSize(value: string | null | undefined): PetSize {
  const normalized = normalizeText(value).toLowerCase();
  if (normalized.includes("pelo corto")) return "pelo_corto";
  if (normalized.includes("pelo largo")) return "pelo_largo";
  if (normalized.includes("pequ")) return "pequeno";
  if (normalized.includes("med")) return "mediano";
  if (normalized.includes("gig")) return "gigante";
  return "grande";
}

export function normalizeRole(value: string | null | undefined): Role {
  if (value === "encargado") return "staff";
  if (value === "groomer") return "groomer";
  if (value === "driver") return "driver";
  return "manager";
}

export function normalizeStatus(cita: Pick<CitaRow, "estado">, registro?: Pick<RegistroServicioRow, "estado">): AppointmentStatus {
  if (registro?.estado === "completado" || cita.estado === "atendida") return "completed";
  if (registro?.estado === "en_progreso") return "in_progress";
  if (cita.estado === "cancelada") return "cancelled";
  if (cita.estado === "no_asistio") return "no_show";
  return "scheduled";
}

export function normalizeSource(value: string | null | undefined): AppointmentSource {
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

export function buildReferenceMaps(users: UsuarioRow[]) {
  const employeeIdMap = new Map<string, number>();
  users
    .slice()
    .sort((a, b) => a.nombre_usuario.localeCompare(b.nombre_usuario))
    .forEach((user, index) => employeeIdMap.set(user.id, index + 1));
  return { employeeIdMap };
}

export function mapBranch(row: SucursalRow) {
  return {
    id: row.id,
    name: row.nombre,
    address: row.direccion,
    phone: row.telefono,
    active: row.activo
  };
}

export function mapCustomer(row: ClienteRow) {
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

export function mapPet(row: MascotaRow, sizeById: Map<number, string | undefined>) {
  return {
    id: row.id,
    customerId: row.cliente_id,
    name: row.nombre,
    species: normalizeSpecies(row.especie),
    breed: normalizeText(row.raza),
    size: normalizeSize(sizeById.get(row.tamano_id)),
    profilePhotoUrl: row.foto_perfil_url ?? undefined,
    birthdate: toIso(row.fecha_nacimiento),
    healthNotes: normalizeText(row.notas_salud),
    behaviorNotes: normalizeText(row.notas_comportamiento)
  };
}

export function buildUsers(args: {
  users: UsuarioRow[];
  peluqueros: PeluqueroRow[];
  assignments: UsuarioSucursalRow[];
  activeBranchIds: number[];
  employeeIdMap: Map<string, number>;
}) {
  const employeeBranchMap = new Map<number, number[]>();
  const employeeIds = new Set(args.users.map((user) => user.id));
  const groomerByUserId = new Map<string, PeluqueroRow>();
  args.peluqueros.forEach((row) => {
    if (row.usuario_id !== null && !groomerByUserId.has(row.usuario_id)) groomerByUserId.set(row.usuario_id, row);
  });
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
      const linkedGroomer = groomerByUserId.get(user.id);
      const id = linkedGroomer?.id ?? args.employeeIdMap.get(user.id) ?? 0;

      return {
        id,
        name: user.nombre,
        email: user.nombre_usuario,
        phone: user.telefono ?? "",
        role: normalizeRole(user.rol),
        branchIds:
          user.rol === "administrador" || user.rol === "propietario" || user.alcance_acceso === "todas_las_sucursales"
            ? args.activeBranchIds
            : employeeBranchMap.get(args.employeeIdMap.get(user.id) ?? id) ?? [],
        active: user.activo,
        calendarColor: linkedGroomer?.color_calendario ?? undefined
      };
    });

  const groomers = args.peluqueros
    .filter((row) => row.activo && (row.usuario_id === null || !employeeIds.has(row.usuario_id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .map((row, index) => {
      const id = row.id;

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

export function buildAppointments(args: {
  citas: CitaRow[];
  registrosByAppointment: Map<number, RegistroServicioRow>;
  createdByMap: Map<string, number>;
}) {
  return args.citas
    .filter((cita) => cita.activo)
    .map((cita) => {
      const registro = args.registrosByAppointment.get(cita.id);

      return {
        id: cita.id,
        branchId: cita.sucursal_id,
        petId: cita.mascota_id,
        groomerId: cita.peluquero_id ?? 0,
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

export function buildAgendaAppointments(rows: CitaAgendaRow[]) {
  return rows
    .filter((row) => row.activo)
    .map((row) => ({
      id: row.id,
      branchId: row.sucursal.id,
      petId: row.mascota.id,
      groomerId: row.peluquero?.id ?? 0,
      serviceIds: [row.servicio.id],
      scheduledStart: row.inicio_programado,
      scheduledEnd: row.fin_programado,
      status: normalizeStatus(row, row.registro_servicio?.activo ? row.registro_servicio : undefined),
      source: normalizeSource(row.origen),
      notes: "",
      createdById: 0
    }));
}

export function buildAgendaReferences(rows: CitaAgendaRow[]) {
  const customers = new Map<number, ReturnType<typeof mapCustomer>>();
  const pets = new Map<number, ReturnType<typeof mapPet>>();

  rows.forEach((row) => {
    const customer = row.mascota.cliente;
    customers.set(customer.id, {
      id: customer.id,
      name: customer.nombre,
      phone: customer.telefono,
      email: "",
      whatsappOptIn: false,
      smsOptIn: false,
      notes: ""
    });
    pets.set(row.mascota.id, {
      id: row.mascota.id,
      customerId: customer.id,
      name: row.mascota.nombre,
      species: normalizeSpecies(row.mascota.especie),
      breed: "",
      size: normalizeSize(row.mascota.tamano.nombre),
      profilePhotoUrl: undefined,
      birthdate: undefined,
      healthNotes: "",
      behaviorNotes: ""
    });
  });

  return { customers: [...customers.values()], pets: [...pets.values()] };
}

export function buildGroomingRecords(args: {
  registros: RegistroServicioRow[];
  preciosServicios: PrecioServicioRow[];
  serviceById: Map<number, ServicioRow>;
  citaById: Map<number, CitaRow>;
  customerNameByPetId: Map<number, string>;
}) {
  const configuredPriceByServiceAndSize = new Map<string, string>();
  args.preciosServicios.forEach((price) => {
    const key = `${price.servicio_id}:${price.tamano_id}`;
    if (price.activo && !configuredPriceByServiceAndSize.has(key)) configuredPriceByServiceAndSize.set(key, price.precio);
  });

  return args.registros
    .filter((registro) => registro.activo)
    .map((registro) => {
      const cita = args.citaById.get(registro.cita_id);
      const customerName = cita ? args.customerNameByPetId.get(cita.mascota_id) : undefined;
      const intakePhotoPaths = (registro.fotos ?? []).filter((photo) => photo.momento === "ingreso").map((photo) => photo.ruta_storage);
      const completionPhotoPaths = (registro.fotos ?? []).filter((photo) => photo.momento === "egreso").map((photo) => photo.ruta_storage);
      const configuredPrice = configuredPriceByServiceAndSize.get(`${registro.servicio_id}:${registro.tamano_id}`);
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
    });
}


export function mapServiceDurations(rows: PrecioServicioRow[], sizeById: Map<number, string>) {
  return rows.map((row) => ({
    serviceId: row.servicio_id,
    species: normalizeSpecies(row.especie),
    size: normalizeSize(sizeById.get(row.tamano_id)),
    minutes: row.duracion_minutos,
    price: row.precio,
    promotionalPrice: row.precio_promocional ?? undefined
  }));
}

export function mapServices(rows: ServicioRow[], serviceDurations: ReturnType<typeof mapServiceDurations>) {
  const durationsByService = new Map<number, number[]>();
  serviceDurations.forEach((duration) => {
    const durations = durationsByService.get(duration.serviceId) ?? [];
    durations.push(duration.minutes);
    durationsByService.set(duration.serviceId, durations);
  });

  return rows
    .filter((service) => service.activo)
    .map((service) => ({
      id: service.id,
      name: service.nombre,
      estimatedDurationMinutes: service.duracion_minutos ?? Math.min(...(durationsByService.get(service.id) ?? []), 30),
      generalDurationMinutes: service.duracion_minutos ?? undefined,
      price: service.precio ?? undefined,
      additional: service.es_adicional,
      active: service.activo
    }));
}

export function mapPaymentMethods(rows: Array<{ id: number; nombre: string; activo: boolean }>) {
  return rows.filter((method) => method.activo).map((method) => ({ id: method.id, name: method.nombre }));
}

export function mapPayments(rows: Array<{ id: number; registro_servicio_id: number; metodo_pago_id: number; monto: string }>) {
  return rows.map((payment) => ({
    id: payment.id,
    recordId: payment.registro_servicio_id,
    methodId: payment.metodo_pago_id,
    amount: payment.monto
  }));
}
