export type ServicioRow = {
  id: number;
  nombre: string;
  intervalo_recordatorio_dias: number | null;
  duracion_minutos: number | null;
  es_adicional: boolean;
  precio: string | null;
  activo: boolean;
};
