import type { DateString } from "./DateString";

export type CuponRow = {
  id: string;
  nombre: string;
  cliente_id: number | null;
  servicio_id: number | null;
  tipo_descuento: string;
  valor: string;
  fecha_expiracion: DateString | null;
  canjeado_en: DateString | null;
  activo: boolean;
  uso_unico: boolean;
  origen: "manual" | "automatico" | "paquete";
  registro_origen_id: number | null;
  creado_por_usuario_id: string | null;
};
