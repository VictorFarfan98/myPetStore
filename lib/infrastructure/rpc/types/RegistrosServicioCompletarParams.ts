export type RegistrosServicioCompletarParams = {
  p_registro_servicio_id: number;
  p_servicio_id: number;
  p_peluquero_id: number;
  p_tamano_id: number;
  p_cupon_id: string | null;
  p_firma_entrega_url: string | null;
  p_notas_servicio: string | null;
  p_calificacion_satisfaccion: number | null;
  p_comentario_satisfaccion: string | null;
  p_precio_base: string;
  p_descuento_cupon: string;
  p_monto_final: string;
  p_monto_pagado: string;
  p_pagos: Array<{ metodo_pago_id: number; monto: string }>;
};
