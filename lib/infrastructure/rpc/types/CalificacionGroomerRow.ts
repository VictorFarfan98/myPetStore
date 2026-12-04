import type { DateString } from "./DateString";

export type CalificacionGroomerRow = {
  id: number;
  peluquero_id: number;
  mascota_id: number;
  registro_servicio_id: number;
  calificacion: number;
  calificacion_notas: string | null;
  creado_en: DateString;
  actualizado_en: DateString;
};
