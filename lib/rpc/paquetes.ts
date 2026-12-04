import "server-only";

import type { PaqueteCrearParams, PaqueteRow } from "@/lib/infrastructure/rpc/types";
import { rpcCall } from "./core";

export function paquetesCrear(params: PaqueteCrearParams) {
  return rpcCall<PaqueteRow>("paquetes_crear", params);
}

export function paquetesActualizar(params: PaqueteCrearParams & { p_id: number }) {
  return rpcCall<PaqueteRow>("paquetes_actualizar", params);
}

export function paquetesListar(p_limite = 20, p_offset = 0) {
  return rpcCall<{ datos: PaqueteRow[]; total: number; limite: number; offset: number }>("paquetes_listar", { p_limite, p_offset });
}

export function paquetesAsignar(p_paquete_id: number, p_cliente_id: number) {
  return rpcCall<{ asignacion: unknown; cupones_generados: number }>("paquetes_asignar", { p_paquete_id, p_cliente_id });
}
