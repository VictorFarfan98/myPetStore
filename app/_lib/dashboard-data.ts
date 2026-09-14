import "server-only";

import {
  buildAgendaAppointments,
  buildReferenceMaps,
  buildUsers,
} from "@/lib/app-data-mappers";
import { todayInGuatemala } from "@/lib/domain/date-time";
import { unwrapRpcResult } from "@/lib/rpc/core";
import { citasObtenerAgenda } from "@/lib/rpc/citas";
import { peluquerosListar } from "@/lib/rpc/peluqueros";
import { reportesSucursalesObtener } from "@/lib/rpc/reportes";
import { sucursalesListar } from "@/lib/rpc/sucursales";
import { usuariosListar } from "@/lib/rpc/usuarios";
import { usuariosSucursalesListar } from "@/lib/rpc/usuarios_sucursales";

const STAFF_REFERENCE_LIMIT = 250;
const ASSIGNMENT_REFERENCE_LIMIT = 1000;

export async function getDashboardData() {
  try {
    const today = todayInGuatemala();
    const from = new Date(`${today}T00:00:00-06:00`);
    const until = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    const [branchesResult, usersResult, groomersResult, assignmentsResult, appointmentsResult, branchReportResult] = await Promise.all([
      sucursalesListar(null, 0),
      usuariosListar(STAFF_REFERENCE_LIMIT, 0),
      peluquerosListar(STAFF_REFERENCE_LIMIT, 0),
      usuariosSucursalesListar(ASSIGNMENT_REFERENCE_LIMIT, 0),
      citasObtenerAgenda({ p_sucursal_id: null, p_fecha_desde: from.toISOString(), p_fecha_hasta: until.toISOString() }),
      reportesSucursalesObtener()
    ]);
    const branchesRows = unwrapRpcResult(branchesResult).datos;
    const usersRows = unwrapRpcResult(usersResult).datos;
    const groomersRows = unwrapRpcResult(groomersResult).datos;
    const assignments = unwrapRpcResult(assignmentsResult).datos;
    const appointments = buildAgendaAppointments(unwrapRpcResult(appointmentsResult));
    const branchReport = unwrapRpcResult(branchReportResult).datos;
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
      totalCompleted: branchReport.reduce((total, branch) => total + branch.completadas, 0),
      upcoming: branchReport.reduce((total, branch) => total + branch.proximas, 0)
    };
  } catch (error) {
    console.error("No se pudo cargar el panel.", error);
    throw new Error("No se pudo cargar el panel.");
  }
}
