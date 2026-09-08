export type PaqueteCrearParams = {
  p_nombre: string;
  p_precio: string;
  p_vigencia_dias: number;
  p_servicios: Array<{ servicio_id: number; cantidad: number }>;
};
