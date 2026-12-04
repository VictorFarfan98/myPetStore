export type ServicioInsertParams = {
  p_nombre: string;
  p_intervalo_recordatorio_dias: number | null;
  p_duracion_minutos: number | null;
  p_es_adicional: boolean;
  p_precio: string | null;
  p_activo: boolean;
};
