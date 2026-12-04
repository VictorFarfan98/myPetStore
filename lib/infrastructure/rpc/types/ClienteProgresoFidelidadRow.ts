import type { DateString } from "./DateString";

export type ClienteProgresoFidelidadRow = {
  cliente_id: number;
  servicio_id: number;
  servicio_nombre: string;
  completados: number;
  requeridos: number;
  primer_progreso_en: DateString | null;
  ultimo_progreso_en: DateString | null;
};
