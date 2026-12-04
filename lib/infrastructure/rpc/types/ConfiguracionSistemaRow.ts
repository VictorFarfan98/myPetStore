import type { DateString } from "./DateString";

export type ConfiguracionSistemaRow = {
  id: number;
  foto_antes_requerida: boolean;
  foto_despues_requerida: boolean;
  dias_anticipacion_recordatorio: number;
  metodo_pago_cupon_id: number;
  habilitar_calificaciones: boolean;
  servicios_requeridos_cupon: number;
  vigencia_cupon_automatico_dias: number;
  fidelidad_dias_para_completar: number;
  fidelidad_dias_inactividad: number | null;
  fidelidad_inicia_en: DateString;
};
