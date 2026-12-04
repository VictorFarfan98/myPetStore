import "server-only";

import { rpcCall } from "./core";
import type { ReportePeluquerosResult, ReporteSucursalesResult } from "@/lib/infrastructure/rpc/types";

export function reportesPeluquerosObtener() {
  return rpcCall<ReportePeluquerosResult>("reportes_peluqueros_obtener");
}

export function reportesSucursalesObtener() {
  return rpcCall<ReporteSucursalesResult>("reportes_sucursales_obtener");
}
