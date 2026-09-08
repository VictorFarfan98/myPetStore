import type { MascotaInsertParams } from "./MascotaInsertParams";

export type MascotaUpdateParams = MascotaInsertParams & {
  p_id: number;
};
