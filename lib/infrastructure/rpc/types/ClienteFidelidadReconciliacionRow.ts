export type ClienteFidelidadReconciliacionRow = {
  cliente_id: number;
  cliente_nombre: string;
  servicio_id: number;
  servicio_nombre: string;
  actual: number;
  esperado: number;
  servicios_completados: number;
  requeridos: number;
};
