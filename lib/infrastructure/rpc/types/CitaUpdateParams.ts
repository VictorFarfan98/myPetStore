import type { DateString } from "./DateString";

export type CitaUpdateParams = {
  p_id: number;
  p_sucursal_id: number;
  p_mascota_id: number;
  p_inicio_programado: DateString;
  p_fin_programado: DateString;
  p_servicio_id: number;
  p_peluquero_id: number;
  p_estado: string;
  p_origen: string;
  p_activo: boolean;
};
