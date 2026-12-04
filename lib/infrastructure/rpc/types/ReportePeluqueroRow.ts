import type { ReporteServicioRow } from "./ReporteServicioRow";

export type ReportePeluqueroRow = {
  peluquero_id: number;
  peluquero_nombre: string;
  servicios_completados: number;
  adicionales_realizados: number;
  duracion_promedio_minutos: number;
  monto_servicios: number;
  monto_adicionales: number;
  monto_total_generado: number;
  calificacion_promedio: number | null;
  servicios: ReporteServicioRow[];
  subservicios: ReporteServicioRow[];
};
