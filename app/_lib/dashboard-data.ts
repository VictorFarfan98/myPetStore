import "server-only";

import {
  buildAgendaAppointments,
  buildReferenceMaps,
  buildUsers,
} from "@/lib/app-data-mappers";
import { todayInGuatemala } from "@/lib/domain/date-time";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasObtenerAgenda, citasObtenerTotalesPanel } from "@/lib/rpc/citas";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { usuariosListar } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";

export async function getDashboardData() {
  try {
    const today = todayInGuatemala();
    const from = new Date(`${today}T00:00:00-06:00`);
    const until = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    const [branchesResult, usersResult, groomersResult, assignmentsResult, appointmentsResult, totalsResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(null, 0),
      peluquerosListar(null, 0),
      usuariosSucursalesListar(null, 0),
      citasObtenerAgenda({ p_sucursal_id: null, p_fecha_desde: from.toISOString(), p_fecha_hasta: until.toISOString() }),
      citasObtenerTotalesPanel()
    ]);
    const branchesRows = unwrapRpcResult(branchesResult).datos;
    const usersRows = unwrapRpcResult(usersResult).datos;
    const groomersRows = unwrapRpcResult(groomersResult).datos;
    const assignments = unwrapRpcResult(assignmentsResult).datos;
    const appointments = buildAgendaAppointments(unwrapRpcResult(appointmentsResult));
    const totals = unwrapRpcResult(totalsResult);
    const activeBranches = branchesRows.filter((branch) => branch.activo);
    const users = usersRows.filter((user) => user.activo);
    const groomers = groomersRows.filter((groomer) => groomer.activo);
    const { employeeIdMap } = buildReferenceMaps(users);

    return {
      users: buildUsers({
        users,
        peluqueros: groomers,
        assignments,
        activeBranchIds: activeBranches.map((branch) => branch.id),
        employeeIdMap
      }),
      todaysAppointments: appointments,
      totalCompleted: totals.completadas,
      upcoming: totals.proximas
    };
  } catch (error) {
    console.error("No se pudo cargar el panel.", error);
    throw new Error("No se pudo cargar el panel.");
  }
}
