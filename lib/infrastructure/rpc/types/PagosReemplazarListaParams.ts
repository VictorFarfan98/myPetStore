export type PagosReemplazarListaParams = {
  p_registro_servicio_id: number;
  p_pagos: Array<{ metodo_pago_id: number; monto: string }>;
  p_motivo?: string | null;
};
