import type { DateString } from "./DateString";

export type CuponInsertParams = {
  p_id: string;
  p_nombre: string;
  p_cliente_id: number | null;
  p_servicio_id: number | null;
  p_tipo_descuento: string;
  p_valor: string;
  p_fecha_expiracion: DateString | null;
  p_uso_unico: boolean;
  p_activo: boolean;
};
