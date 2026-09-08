import type { DateString } from "./DateString";

export type CitaRow = {
  id: number;
  mascota_id: number;
  sucursal_id: number;
  servicio_id: number;
  peluquero_id: number | null;
  creada_por_usuario_id: string;
  inicio_programado: DateString;
  fin_programado: DateString;
  estado: string;
  origen: string;
  activo: boolean;
};
