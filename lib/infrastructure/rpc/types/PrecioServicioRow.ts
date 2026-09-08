export type PrecioServicioRow = {
  servicio_id: number;
  especie: "perro" | "gato" | "otro";
  tamano_id: number;
  precio: string;
  precio_promocional: string | null;
  duracion_minutos: number;
  activo: boolean;
};
