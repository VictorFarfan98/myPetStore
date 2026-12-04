import type { DateString } from "./DateString";
import type { PaqueteServicioRow } from "./PaqueteServicioRow";

export type PaqueteAsignacionRow = {
  id: number;
  cliente_id: number;
  cliente_nombre: string;
  precio_pagado: string | number;
  fecha_expiracion: DateString;
  servicios_incluidos: PaqueteServicioRow[];
  asignado_por_usuario_id: string;
  asignado_en: DateString;
};
