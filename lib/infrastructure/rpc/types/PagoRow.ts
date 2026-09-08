export type PagoRow = {
  id: number;
  registro_servicio_id: number;
  metodo_pago_id: number;
  monto: string;
  activo: boolean;
  creado_por_usuario_id: string | null;
};
