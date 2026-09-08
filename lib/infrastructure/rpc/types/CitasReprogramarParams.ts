import type { DateString } from "./DateString";

export type CitasReprogramarParams = {
  p_cita_id: number;
  p_inicio_programado: DateString;
  p_servicio_id: number;
  p_peluquero_id: number;
};
