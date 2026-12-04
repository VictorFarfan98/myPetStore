import "server-only";

import type {
  RegistroServicioInsertParams,
  RegistroServicioIniciarParams,
  RegistroServicioRow,
  RegistroServicioUpdateParams,
  RegistroServicioAdicionalesParams,
  RegistroServicioFotoRow,
  RegistroServicioFotosAgregarParams,
  RegistrosServicioCompletarParams
} from "@/lib/infrastructure/rpc/types";
import { rpcCall } from "./core";

export function registrosServicioInsertar(params: RegistroServicioInsertParams) {
  return rpcCall<RegistroServicioRow>("registros_servicio_insertar", params);
}

export function registrosServicioIniciar(params: RegistroServicioIniciarParams) {
  return rpcCall<RegistroServicioRow>("registros_servicio_iniciar", params);
}

export function registrosServicioObtenerPorId(p_id: number) {
  return rpcCall<RegistroServicioRow>("registros_servicio_obtener_por_id", { p_id });
}

export function registrosServicioListar(p_limite: number | null = null, p_offset = 0, p_sucursal_id: number | null = null) {
  return rpcCall<{ datos: RegistroServicioRow[]; total: number; limite: number | null; offset: number }>(
    "registros_servicio_listar",
    { p_limite, p_offset, p_sucursal_id }
  );
}

export function registrosServicioListarPorRango(p_fecha_desde: string, p_fecha_hasta: string, p_sucursal_id: number | null = null) {
  return rpcCall<{ datos: RegistroServicioRow[]; total: number; limite: null; offset: 0 }>(
    "registros_servicio_listar_por_rango",
    { p_fecha_desde, p_fecha_hasta, p_sucursal_id }
  );
}

export function registrosServicioListarTodos(p_limite: number | null = null, p_offset = 0) {
  return rpcCall<{ datos: RegistroServicioRow[]; total: number; limite: number | null; offset: number }>(
    "registros_servicio_listar_todos",
    { p_limite, p_offset }
  );
}

export function registrosServicioActualizar(params: RegistroServicioUpdateParams) {
  return rpcCall<RegistroServicioRow>("registros_servicio_actualizar", params);
}

export function registrosServicioEliminar(p_id: number) {
  return rpcCall<RegistroServicioRow>("registros_servicio_eliminar", { p_id });
}

export function registrosServicioAdicionalesReemplazar(params: RegistroServicioAdicionalesParams) {
  return rpcCall<unknown>("registros_servicio_adicionales_reemplazar", params);
}

export function registrosServicioFotosAgregar(params: RegistroServicioFotosAgregarParams) {
  return rpcCall<RegistroServicioFotoRow[]>("registros_servicio_fotos_agregar", params);
}

export function registrosServicioFotosListar(p_registro_servicio_id: number, p_momento: "ingreso" | "egreso" | null = null) {
  return rpcCall<RegistroServicioFotoRow[]>("registros_servicio_fotos_listar", { p_registro_servicio_id, p_momento });
}

export function registrosServicioPromocionAplicar(p_registro_servicio_id: number, p_usar_promocion: boolean) {
  return rpcCall<RegistroServicioRow>("registros_servicio_promocion_aplicar", { p_registro_servicio_id, p_usar_promocion });
}

export function registrosServicioCompletar(params: RegistrosServicioCompletarParams) {
  return rpcCall<Record<string, unknown>>("registros_servicio_completar", params);
}

export function registrosServicioObtenerDetalle(p_registro_servicio_id: number) {
  return rpcCall<Record<string, unknown>>("registros_servicio_obtener_detalle", { p_registro_servicio_id });
}
