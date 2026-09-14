import type { DateString } from "./DateString";
import type { PaqueteAsignacionRow } from "./PaqueteAsignacionRow";
import type { PaqueteServicioRow } from "./PaqueteServicioRow";

export type PaqueteRow = {
  id: number;
  nombre: string;
  precio: string | number;
  vigencia_dias: number;
  activo: boolean;
  creado_por_usuario_id: string;
  creado_en: DateString;
  servicios: PaqueteServicioRow[];
  asignaciones: PaqueteAsignacionRow[];
  asignaciones_total: number;
};
