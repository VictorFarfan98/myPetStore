import type { ServicioInsertParams } from "./ServicioInsertParams";

export type ServicioUpdateParams = ServicioInsertParams & {
  p_id: number;
};
