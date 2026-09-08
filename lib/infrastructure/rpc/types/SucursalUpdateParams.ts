import type { SucursalInsertParams } from "./SucursalInsertParams";

export type SucursalUpdateParams = SucursalInsertParams & {
  p_id: number;
};
