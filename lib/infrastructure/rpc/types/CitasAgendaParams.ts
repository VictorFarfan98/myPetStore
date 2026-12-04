import type { DateString } from "./DateString";

export type CitasAgendaParams = {
  p_sucursal_id: number | null;
  p_fecha_desde: DateString;
  p_fecha_hasta: DateString;
};
