import "server-only";

import { emptyAppData } from "@/lib/empty-app-data";
import {
  buildAppointments,
  buildReferenceMaps,
  buildUsers,
  mapBranch
} from "@/lib/app-data-mappers";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasListar } from "@/lib/rpc/citas";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { registrosServicioListar } from "@/lib/rpc/registros_servicio";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { usuariosListar } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";
import type { AppData } from "@/lib/domain/types";

export async function getDashboardData(): Promise<AppData> {
  try {
    const [branchesResult, usersResult, groomersResult, assignmentsResult, appointmentsResult, recordsResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      citasListar(null, 0),
      registrosServicioListar(null, 0, null)
    ]);
    const branchesRows = unwrapRpcResult(branchesResult).datos;
    const usersRows = unwrapRpcResult(usersResult).datos;
    const groomersRows = unwrapRpcResult(groomersResult).datos;
    const assignments = unwrapRpcResult(assignmentsResult).datos;
    const appointmentsRows = unwrapRpcResult(appointmentsResult).datos;
    const recordsRows = unwrapRpcResult(recordsResult).datos;
    const branches = branchesRows.filter((branch) => branch.activo).map(mapBranch);
    const users = usersRows.filter((user) => user.activo);
    const groomers = groomersRows.filter((groomer) => groomer.activo);
    const { employeeIdMap, groomerMap } = buildReferenceMaps(users, groomers);
    const recordsByAppointment = new Map(recordsRows.map((record) => [record.cita_id, record]));

    return {
      ...emptyAppData,
      branches,
      users: buildUsers({
        users,
        peluqueros: groomers,
        assignments,
        activeBranchIds: branches.map((branch) => branch.id),
        employeeIdMap,
        groomerIdMap: groomerMap
      }),
      appointments: buildAppointments({
        citas: appointmentsRows,
        registrosByAppointment: recordsByAppointment,
        createdByMap: employeeIdMap,
        groomerMap
      })
    };
  } catch (error) {
    console.error("No se pudo cargar el panel.", error);
    throw new Error("No se pudo cargar el panel.");
  }
}
