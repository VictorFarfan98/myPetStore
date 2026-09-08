import "server-only";

import { emptyAppData } from "@/lib/empty-app-data";
import {
  buildAppointments,
  buildReferenceMaps,
  buildUsers,
  mapBranch,
  mapCustomer,
  mapPet,
  mapServiceDurations,
  mapServices
} from "@/lib/app-data-mappers";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasListar } from "@/lib/rpc/citas";
import { clientesListar } from "@/lib/rpc/clientes";
import { mascotasListar } from "@/lib/rpc/mascotas";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { preciosServiciosListar } from "@/lib/rpc/precios_servicios";
import { registrosServicioListar } from "@/lib/rpc/registros_servicio";
import { serviciosListar } from "@/lib/rpc/servicios";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { tamanosListar } from "@/lib/rpc/tamanos";
import { usuariosListar, usuariosObtenerPerfilActual } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";
import type { AppData, SystemRole } from "@/lib/domain/types";

export async function getAgendaData(): Promise<AppData> {
  try {
    const [branchesResult, usersResult, groomersResult, assignmentsResult, customersResult, petsResult, sizesResult, servicesResult, pricesResult, appointmentsResult, recordsResult, profileResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      clientesListar(null, 0),
      mascotasListar(null, 0),
      tamanosListar(null, 0),
      serviciosListar(null, 0),
      preciosServiciosListar(null, 0),
      citasListar(null, 0),
      registrosServicioListar(null, 0, null),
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
    const appointmentsRows = unwrapRpcResult(appointmentsResult).datos;
    const recordsRows = unwrapRpcResult(recordsResult).datos;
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
    const recordsByAppointment = new Map(recordsRows.map((record) => [record.cita_id, record]));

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
      appointments: buildAppointments({
        citas: appointmentsRows,
        registrosByAppointment: recordsByAppointment,
        createdByMap: employeeIdMap,
        groomerMap
      })
    };
  } catch (error) {
    console.error("No se pudo cargar la agenda.", error);
    return emptyAppData;
  }
}
