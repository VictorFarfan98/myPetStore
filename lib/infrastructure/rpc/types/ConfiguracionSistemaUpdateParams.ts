export type ConfiguracionSistemaUpdateParams = {
  p_foto_antes_requerida: boolean;
  p_foto_despues_requerida: boolean;
  p_dias_anticipacion_recordatorio: number;
  p_metodo_pago_cupon_id: number;
  p_habilitar_calificaciones: boolean;
  p_servicios_requeridos_cupon: number;
  p_vigencia_cupon_automatico_dias: number;
  p_fidelidad_dias_para_completar: number;
  p_fidelidad_dias_inactividad: number | null;
};
