import type { DateString } from "./DateString";

export type AuditoriaRow = {
  id: number;
  tipo_entidad: string;
  entidad_id: string;
  accion: string;
  valores_anteriores: Record<string, unknown> | null;
  valores_nuevos: Record<string, unknown> | null;
  sucursal_id: number | null;
  usuario_id: string | null;
  motivo: string | null;
  creado_en: DateString;
};
