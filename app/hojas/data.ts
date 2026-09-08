import "server-only";

import { emptyAppData } from "@/lib/empty-app-data";
import {
  buildAppointments,
  buildGroomingRecords,
  buildReferenceMaps,
  buildUsers,
  dateInGuatemala,
  mapBranch,
  mapCustomer,
  mapPaymentMethods,
  mapPayments,
  mapPet,
  mapServiceDurations,
  mapServices,
  toIso
} from "@/lib/app-data-mappers";
import { createUserSupabaseClient } from "@/lib/supabase/server";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasListar } from "@/lib/rpc/citas";
import { clientesListar } from "@/lib/rpc/clientes";
import { configuracionSistemaObtener } from "@/lib/rpc/configuracion_sistema";
import { mascotasListar } from "@/lib/rpc/mascotas";
import { metodosPagoListar } from "@/lib/rpc/metodos_pago";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { preciosServiciosListar } from "@/lib/rpc/precios_servicios";
import { recordatoriosCitasListar } from "@/lib/rpc/recordatorios_citas";
import { registrosServicioListar } from "@/lib/rpc/registros_servicio";
import { serviciosListar } from "@/lib/rpc/servicios";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { tamanosListar } from "@/lib/rpc/tamanos";
import { usuariosListar, usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";
import type { AppData, SystemRole } from "@/lib/domain/types";
import type { PagoRow } from "@/lib/infrastructure/rpc/types";

export async function getHojasData(options: { recordsLimit?: number; recordsOffset?: number; recordsBranchId?: number | null; recordsDate?: string; includeReminderLogs?: boolean } = {}): Promise<AppData> {
  try {
    const [branchesResult, usersResult, groomersResult, assignmentsResult, customersResult, petsResult, sizesResult, servicesResult, pricesResult, paymentMethodsResult, appointmentsResult, recordsResult, profileResult, configResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      clientesListar(null, 0),
      mascotasListar(null, 0),
      tamanosListar(null, 0),
      serviciosListar(null, 0),
      preciosServiciosListar(null, 0),
      metodosPagoListar(null, 0),
      citasListar(null, 0),
      registrosServicioListar(options.recordsLimit ?? null, options.recordsOffset ?? 0, options.recordsBranchId ?? null),
      usuariosObtenerPerfilActual(),
      configuracionSistemaObtener()
    ]);
    const branchesRows = unwrapRpcResult(branchesResult).datos;
    const usersRows = unwrapRpcResult(usersResult).datos;
    const groomersRows = unwrapRpcResult(groomersResult).datos;
    const assignments = unwrapRpcResult(assignmentsResult).datos;
    const customersRows = unwrapRpcResult(customersResult).datos;
    const petsRows = unwrapRpcResult(petsResult).datos;
    const sizesRows = unwrapRpcResult(sizesResult).datos;
    const servicesRows = unwrapRpcResult(servicesResult).datos;
    const pricesRows = unwrapRpcResult(pricesResult).datos;
    const paymentMethodRows = unwrapRpcResult(paymentMethodsResult).datos;
    const appointmentsRows = unwrapRpcResult(appointmentsResult).datos;
    const recordsRows = unwrapRpcResult(recordsResult).datos;
    const profile = unwrapRpcResult(profileResult);
    const config = unwrapRpcResult(configResult);
    const reminderLogs = options.includeReminderLogs ? unwrapRpcResult(await recordatoriosCitasListar(null, 0)).datos : [];
    const branches = branchesRows.filter((branch) => branch.activo).map(mapBranch);
    const users = usersRows.filter((user) => user.activo);
    const groomers = groomersRows.filter((groomer) => groomer.activo);
    const customers = customersRows.filter((customer) => customer.activo).map(mapCustomer);
    const sizes = sizesRows.filter((size) => size.activo);
    const pets = petsRows.filter((pet) => pet.activo);
    const allServices = new Map(servicesRows.map((service) => [service.id, service]));
    const sizeById = new Map(sizes.map((size) => [size.id, size.nombre]));
    const serviceDurations = mapServiceDurations(pricesRows, sizeById);
    const { employeeIdMap, groomerMap } = buildReferenceMaps(users, groomers);
    const recordsByAppointment = new Map(recordsRows.map((record) => [record.cita_id, record]));
    const customerNameByPetId = new Map(pets.map((pet) => [pet.id, customers.find((customer) => customer.id === pet.cliente_id)?.name ?? ""]));
    const appointments = buildAppointments({
      citas: appointmentsRows,
      registrosByAppointment: recordsByAppointment,
      createdByMap: employeeIdMap,
      groomerMap
    });
    const recordAppointments = options.recordsDate
      ? new Set(appointmentsRows.filter((appointment) => dateInGuatemala(appointment.inicio_programado) === options.recordsDate).map((appointment) => appointment.id))
      : undefined;
    const groomingRecords = await buildGroomingRecords({
      registros: recordAppointments ? recordsRows.filter((record) => recordAppointments.has(record.cita_id)) : recordsRows,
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
      if (result.error) throw new Error(`No se pudieron cargar los pagos: ${result.error.message}`);
      payments = (result.data ?? []) as PagoRow[];
    }

    return {
      ...emptyAppData,
      currentUserRole: String(profile.rol ?? "") as SystemRole,
      currentGroomerId: Number.isInteger(Number(profile.peluquero_id)) && Number(profile.peluquero_id) > 0 ? Number(profile.peluquero_id) : undefined,
      ratingsEnabled: config.habilitar_calificaciones,
      branches,
      users: buildUsers({
        users,
        peluqueros: groomers,
        assignments,
        activeBranchIds: branches.map((branch) => branch.id),
        employeeIdMap,
        groomerIdMap: groomerMap
      }),
      customers,
      pets: pets.map((pet) => mapPet(pet, sizeById)),
      sizes: sizes.map((size) => ({ id: size.id, name: size.nombre, species: size.especie === "perro" || size.especie === "gato" ? size.especie : "otro" })),
      services: mapServices(servicesRows, serviceDurations),
      serviceDurations,
      paymentMethods: mapPaymentMethods(paymentMethodRows),
      payments: mapPayments(payments),
      appointments,
      groomingRecords,
      groomingRecordsTotal: recordsResult.data?.total,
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
    console.error("No se pudieron cargar las hojas de servicio.", error);
    return emptyAppData;
  }
}
