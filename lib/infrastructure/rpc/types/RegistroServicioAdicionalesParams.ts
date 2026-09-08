export type RegistroServicioAdicionalesParams = {
  p_registro_servicio_id: number;
  p_adicionales: Array<{ servicio_id: number; cantidad: number }>;
};
