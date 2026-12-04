import type { DateString } from "./DateString";

export type CitaInsertParams = {
  p_sucursal_id: number;
  p_mascota_id: number;
  p_inicio_programado: DateString;
  p_servicio_id: number;
  p_peluquero_id: number;
  p_origen: string;
};
