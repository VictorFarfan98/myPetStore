import type { DateString } from "./DateString";

export type MascotaRow = {
  id: number;
  cliente_id: number;
  nombre: string;
  especie: string;
  raza: string;
  tamano_id: number;
  foto_perfil_url: string | null;
  fecha_nacimiento: DateString | null;
  notas_salud: string | null;
  notas_comportamiento: string | null;
  intervalo_preferido_dias: number | null;
  activo: boolean;
};
