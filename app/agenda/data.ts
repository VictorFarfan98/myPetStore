import "server-only";

import { emptyAppData } from "@/lib/empty-app-data";
import {
  buildAgendaAppointments,
  buildReferenceMaps,
  buildUsers,
  mapBranch,
  mapCustomer,
  mapPet,
  mapServiceDurations,
  mapServices
} from "@/lib/app-data-mappers";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasObtenerAgenda } from "@/lib/rpc/citas";
import { clientesListar } from "@/lib/rpc/clientes";
import { mascotasListar } from "@/lib/rpc/mascotas";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { preciosServiciosListar } from "@/lib/rpc/precios_servicios";
import { serviciosListar } from "@/lib/rpc/servicios";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { tamanosListar } from "@/lib/rpc/tamanos";
import { usuariosListar, usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";
import type { AppData, SystemRole } from "@/lib/domain/types";
import { todayInGuatemala } from "@/lib/domain/date-time";

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function mondayOf(date: Date) {
  return addDays(date, -((date.getUTCDay() + 6) % 7));
}

function guatemalaMidnight(date: Date) {
  return `${dateKey(date)}T00:00:00-06:00`;
}

export function normalizeAgendaDate(value: unknown) {
  const candidate = typeof value === "string" ? value : "";
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? new Date(`${candidate}T12:00:00Z`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) && dateKey(parsed) === candidate ? candidate : todayInGuatemala();
}

function agendaRange(date: string, view: "day" | "week" | "month") {
  const selected = new Date(`${date}T12:00:00Z`);
  let start = selected;
  let end = addDays(selected, 1);

  if (view === "week") {
    start = mondayOf(selected);
    end = addDays(start, 7);
  }

  if (view === "month") {
    const monthStart = new Date(Date.UTC(selected.getUTCFullYear(), selected.getUTCMonth(), 1, 12));
    const monthEnd = new Date(Date.UTC(selected.getUTCFullYear(), selected.getUTCMonth() + 1, 0, 12));
    start = mondayOf(monthStart);
    end = addDays(mondayOf(monthEnd), 7);
  }

  return { from: guatemalaMidnight(start), until: guatemalaMidnight(end) };
}

export async function getAgendaData(query: { date: string; view: "day" | "week" | "month"; branchId: number | null }): Promise<AppData> {
  try {
    const date = normalizeAgendaDate(query.date);
    const range = agendaRange(date, query.view);
    const [branchesResult, usersResult, groomersResult, assignmentsResult, customersResult, petsResult, sizesResult, servicesResult, pricesResult, appointmentsResult, profileResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      clientesListar(null, 0),
      mascotasListar(null, 0),
      tamanosListar(null, 0),
      serviciosListar(null, 0),
      preciosServiciosListar(null, 0),
      citasObtenerAgenda({ p_sucursal_id: query.branchId, p_fecha_desde: range.from, p_fecha_hasta: range.until }),
      usuariosObtenerPerfilActual()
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
    const agendaRows = unwrapRpcResult(appointmentsResult);
    const profile = unwrapRpcResult(profileResult);
    const branches = branchesRows.filter((branch) => branch.activo).map(mapBranch);
    const users = usersRows.filter((user) => user.activo);
    const groomers = groomersRows.filter((groomer) => groomer.activo);
    const customers = customersRows.filter((customer) => customer.activo).map(mapCustomer);
    const sizes = sizesRows.filter((size) => size.activo);
    const pets = petsRows.filter((pet) => pet.activo);
    const sizeById = new Map(sizes.map((size) => [size.id, size.nombre]));
    const serviceDurations = mapServiceDurations(pricesRows, sizeById);
    const { employeeIdMap, groomerMap } = buildReferenceMaps(users, groomers);

    return {
      ...emptyAppData,
      currentUserRole: String(profile.rol ?? "") as SystemRole,
      currentGroomerId: Number.isInteger(Number(profile.peluquero_id)) && Number(profile.peluquero_id) > 0 ? Number(profile.peluquero_id) : undefined,
      ratingsEnabled: true,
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
      appointments: buildAgendaAppointments(agendaRows)
    };
  } catch (error) {
    console.error("No se pudo cargar la agenda.", error);
    throw new Error("No se pudo cargar la agenda.");
  }
}
