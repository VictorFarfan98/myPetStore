import "server-only";

import { emptyAppData } from "@/lib/empty-app-data";
import {
  buildAppointments,
  buildAgendaReferences,
  buildGroomingRecords,
  buildReferenceMaps,
  buildUsers,
  mapBranch,
  mapCustomer,
  mapPaymentMethods,
  mapPayments,
  mapPet,
  mapServiceDurations,
  mapServices
} from "@/lib/app-data-mappers";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { listFleaTreatmentsByRecord } from "@/lib/rpc/antipulgas";
import { citasObtenerAgenda } from "@/lib/rpc/citas";
import { configuracionSistemaObtener } from "@/lib/rpc/configuracion_sistema";
import { metodosPagoListar } from "@/lib/rpc/metodos_pago";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { preciosServiciosListar } from "@/lib/rpc/precios_servicios";
import { registrosServicioListar, registrosServicioListarPorRango } from "@/lib/rpc/registros_servicio";
import { serviciosListar } from "@/lib/rpc/servicios";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { tamanosListar } from "@/lib/rpc/tamanos";
import { usuariosListar, usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";
import type { SystemRole } from "@/lib/domain/types";
import type { FleaTreatment } from "@/lib/domain/types/FleaTreatment";
import { fleaTreatmentLabels } from "@/lib/labels";
import type { HojasData } from "./_components/types/HojasData";
import type { ClienteRow, CitaAgendaRow, CitaRow, MascotaRow, PagoRow, RegistroServicioRow } from "@/lib/infrastructure/rpc/types";

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function guatemalaMidnight(date: Date) {
  return `${date.toISOString().slice(0, 10)}T00:00:00-06:00`;
}

function hojasDateRange(date: string) {
  const selected = new Date(`${date}T12:00:00Z`);
  return { from: guatemalaMidnight(selected), until: guatemalaMidnight(addDays(selected, 1)) };
}

async function loadDateAppointments(date: string, branchId: number | null) {
  const range = hojasDateRange(date);
  const rows = unwrapRpcResult(await citasObtenerAgenda({
    p_sucursal_id: branchId,
    p_fecha_desde: range.from,
    p_fecha_hasta: range.until
  }));

  return {
    rows,
    appointments: rows.map((row: CitaAgendaRow): CitaRow => ({
      id: row.id,
      mascota_id: row.mascota.id,
      sucursal_id: row.sucursal.id,
      servicio_id: row.servicio.id,
      peluquero_id: row.peluquero?.id ?? null,
      creada_por_usuario_id: "",
      inicio_programado: row.inicio_programado,
      fin_programado: row.fin_programado,
      estado: row.estado,
      origen: row.origen,
      activo: row.activo
    }))
  };
}

async function loadHistoryAppointments(records: RegistroServicioRow[]) {
  if (!records.length) return [];
  const supabase = await createUserSupabaseClient();
  const result = await supabase
    .from("citas")
    .select("id, mascota_id, sucursal_id, servicio_id, peluquero_id, creada_por_usuario_id, inicio_programado, fin_programado, estado, origen, activo")
    .in("id", records.map((record) => record.cita_id))
    .eq("activo", true);
  if (result.error) {
    console.error("Error al cargar las citas del historial", { code: result.error.code });
    throw new Error("No se pudieron cargar las citas del historial.");
  }
  return (result.data ?? []) as CitaRow[];
}

async function loadHistoryReferences(appointments: CitaRow[], sizeById: Map<number, string>) {
  const petIds = [...new Set(appointments.map((appointment) => appointment.mascota_id))];
  if (!petIds.length) return { customers: [], pets: [] };

  const supabase = await createUserSupabaseClient();
  const petsResult = await supabase
    .from("mascotas")
    .select("id, cliente_id, nombre, especie, raza, tamano_id, foto_perfil_url, fecha_nacimiento, notas_salud, notas_comportamiento, intervalo_preferido_dias, activo")
    .in("id", petIds)
    .eq("activo", true);
  if (petsResult.error) throw new Error("No se pudieron cargar las mascotas del historial.");

  const customerIds = [...new Set((petsResult.data ?? []).map((pet) => pet.cliente_id))];
  const customersResult = customerIds.length
    ? await supabase.from("clientes").select("id, nombre, telefono, email, whatsapp_opt_in, sms_opt_in, notas, activo").in("id", customerIds).eq("activo", true)
    : { data: [], error: null };
  if (customersResult.error) throw new Error("No se pudieron cargar los clientes del historial.");

  const customers = (customersResult.data ?? []) as ClienteRow[];
  const pets = (petsResult.data ?? []) as MascotaRow[];
  const customerIdsSet = new Set(customers.map((customer) => customer.id));
  return {
    customers: customers.map(mapCustomer),
    pets: pets.filter((pet) => customerIdsSet.has(pet.cliente_id)).map((pet) => mapPet(pet, sizeById))
  };
}

export async function getHojasData(options: { recordsLimit?: number; recordsOffset?: number; recordsBranchId?: number | null; recordsDate?: string } = {}): Promise<HojasData> {
  try {
    const [branchesResult, usersResult, groomersResult, assignmentsResult, sizesResult, servicesResult, pricesResult, paymentMethodsResult, appointmentsResult, recordsResult, profileResult, configResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      tamanosListar(null, 0),
      serviciosListar(null, 0),
      preciosServiciosListar(null, 0),
      metodosPagoListar(null, 0),
      options.recordsDate ? loadDateAppointments(options.recordsDate, options.recordsBranchId ?? null) : Promise.resolve(null),
      options.recordsDate
        ? (() => {
            const range = hojasDateRange(options.recordsDate);
            return registrosServicioListarPorRango(range.from, range.until, options.recordsBranchId ?? null);
          })()
        : registrosServicioListar(options.recordsLimit ?? null, options.recordsOffset ?? 0, options.recordsBranchId ?? null),
      usuariosObtenerPerfilActual(),
      configuracionSistemaObtener()
    ]);
    const branchesRows = unwrapRpcResult(branchesResult).datos;
    const usersRows = unwrapRpcResult(usersResult).datos;
    const groomersRows = unwrapRpcResult(groomersResult).datos;
    const assignments = unwrapRpcResult(assignmentsResult).datos;
    const sizesRows = unwrapRpcResult(sizesResult).datos;
    const servicesRows = unwrapRpcResult(servicesResult).datos;
    const pricesRows = unwrapRpcResult(pricesResult).datos;
    const paymentMethodRows = unwrapRpcResult(paymentMethodsResult).datos;
    const recordsRows = unwrapRpcResult(recordsResult).datos;
    const [appointmentsRows, fleaTreatments] = await Promise.all([
      appointmentsResult?.appointments ?? loadHistoryAppointments(recordsRows),
      listFleaTreatmentsByRecord(recordsRows.map((record) => record.id))
    ]);
    const fleaTreatmentsByRecord: Record<number, FleaTreatment[]> = {};
    for (const treatment of fleaTreatments) {
      (fleaTreatmentsByRecord[treatment.recordId] ??= []).push(treatment);
    }
    const profile = unwrapRpcResult(profileResult);
    const config = unwrapRpcResult(configResult);
    const branches = branchesRows.filter((branch) => branch.activo).map(mapBranch);
    const users = usersRows.filter((user) => user.activo);
    const groomers = groomersRows.filter((groomer) => groomer.activo);
    const sizes = sizesRows.filter((size) => size.activo);
    const sizeById = new Map(sizes.map((size) => [size.id, size.nombre]));
    const references = appointmentsResult ? buildAgendaReferences(appointmentsResult.rows) : await loadHistoryReferences(appointmentsRows, sizeById);
    const { customers, pets } = references;
    const allServices = new Map(servicesRows.map((service) => [service.id, service]));
    const serviceDurations = mapServiceDurations(pricesRows, sizeById);
    const { employeeIdMap } = buildReferenceMaps(users);
    const recordsByAppointment = new Map(recordsRows.map((record) => [record.cita_id, record]));
    const customerById = new Map(customers.map((customer) => [customer.id, customer]));
    const customerNameByPetId = new Map(pets.map((pet) => [pet.id, customerById.get(pet.customerId)?.name ?? ""]));
    const appointments = buildAppointments({
      citas: appointmentsRows,
      registrosByAppointment: recordsByAppointment,
      createdByMap: employeeIdMap
    });
    const groomingRecords = buildGroomingRecords({
      registros: recordsRows,
      preciosServicios: pricesRows,
      serviceById: allServices,
      citaById: new Map(appointmentsRows.map((appointment) => [appointment.id, appointment])),
      customerNameByPetId
    });
    let payments: PagoRow[] = [];
    if (recordsRows.length > 0) {
      const supabase = await createUserSupabaseClient();
      const result = await supabase
        .from("pagos")
        .select("id, registro_servicio_id, metodo_pago_id, monto")
        .in("registro_servicio_id", recordsRows.map((record) => record.id))
        .eq("activo", true);
      if (result.error) {
        console.error("Error al cargar los pagos del historial", { code: result.error.code });
        throw new Error("No se pudieron cargar los pagos.");
      }
      payments = (result.data ?? []) as PagoRow[];
    }

    return {
      ...emptyAppData,
      currentUserRole: String(profile.rol ?? "") as SystemRole,
      ratingsEnabled: config.habilitar_calificaciones,
      branches,
      users: buildUsers({
        users,
        peluqueros: groomers,
        assignments,
        activeBranchIds: branches.map((branch) => branch.id),
        employeeIdMap
      }),
      customers,
      pets,
      sizes: sizes.map((size) => ({ id: size.id, name: size.nombre, species: size.especie === "perro" || size.especie === "gato" ? size.especie : "otro" })),
      services: mapServices(servicesRows, serviceDurations),
      serviceDurations,
      paymentMethods: mapPaymentMethods(paymentMethodRows),
      payments: mapPayments(payments),
      appointments,
      groomingRecords: groomingRecords.map((record) => ({
        ...record,
        serviceItems: [
          ...(record.serviceItems ?? []),
          ...(fleaTreatmentsByRecord[record.id] ?? []).map((entry) => ({
            name: `Antipulgas · ${fleaTreatmentLabels[entry.kind]} · ${entry.product}`,
            price: entry.price.toFixed(2)
          }))
        ]
      })),
      fleaTreatmentsByRecord,
      closedAppointmentIds: appointmentsRows.filter((appointment) =>
        !appointment.activo || appointment.estado === "cancelada" || appointment.estado === "no_asistio"
      )
        .map((appointment) => appointment.id),
      groomingRecordsTotal: recordsResult.data?.total,
      reminderLogs: []
    };
  } catch (error) {
    console.error("No se pudieron cargar las hojas de servicio.", error);
    throw new Error("No se pudieron cargar las hojas de servicio.");
  }
}
