export type RegistroServicioInsertParams = {
  p_cita_id: number;
  p_servicio_id: number;
  p_peluquero_id: number;
  p_tamano_id: number;
  p_heridas_visibles: boolean;
  p_raspones: boolean;
  p_piel_irritada: boolean;
  p_costras: boolean;
  p_inflamacion: boolean;
  p_cojera: boolean;
  p_dolor_al_tocar: boolean;
  p_pulgas: boolean;
  p_garrapatas: boolean;
  p_piojos: boolean;
  p_observaciones_ingreso: string | null;
  p_firma_ingreso_url: string | null;
  p_notas_servicio: string | null;
};
