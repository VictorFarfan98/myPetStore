import type { MetodoPagoInsertParams } from "./MetodoPagoInsertParams";

export type MetodoPagoUpdateParams = MetodoPagoInsertParams & {
  p_id: number;
};
