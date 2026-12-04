export type PrecioServicioInsertParams = {
  p_servicio_id: number;
  p_especie: "perro" | "gato" | "otro";
  p_tamano_id: number;
  p_precio: string;
  p_precio_promocional: string | null;
  p_duracion_minutos: number;
  p_activo: boolean;
};
