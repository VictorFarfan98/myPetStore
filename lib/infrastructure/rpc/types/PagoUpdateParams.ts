import type { PagoInsertParams } from "./PagoInsertParams";

export type PagoUpdateParams = PagoInsertParams & {
  p_id: number;
};
