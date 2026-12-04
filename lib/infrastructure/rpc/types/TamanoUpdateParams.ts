import type { TamanoInsertParams } from "./TamanoInsertParams";

export type TamanoUpdateParams = TamanoInsertParams & {
  p_id: number;
};
