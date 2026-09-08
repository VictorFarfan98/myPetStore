import type { DateString } from "./DateString";

export type MascotaInsertParams = {
  p_cliente_id: number;
  p_nombre: string;
  p_especie: string;
  p_raza: string;
  p_tamano_id: number;
  p_foto_perfil_url: string | null;
  p_fecha_nacimiento: DateString | null;
  p_notas_salud: string | null;
  p_notas_comportamiento: string | null;
  p_intervalo_preferido_dias: number | null;
  p_activo: boolean;
};
